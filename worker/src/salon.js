// Salon : la conversation et les propositions de jeu entre deux joueurs, pendant toute leur session.
// Le salon ne joue pas : chaque partie garde sa propre salle. Il porte le chat, la présence et les propositions
// (« revanche », « autre jeu »), puis transmet le code de la nouvelle partie à l'autre joueur.
import { DurableObject } from 'cloudflare:workers';

const EXPIRY_MS = 24 * 60 * 60 * 1000;
const PROPOSAL_MS = 60 * 1000;
const COOLDOWN_MS = 8 * 1000;
const MAX_CHAT = 200;
const GAMES = ['amiral', 'morpion', 'c4', 'dames', 'mastermind', 'memory', 'pendu', 'des', 'dominos', 'awale', 'ramses', 'dessin'];
const CODE_RE = /^[A-HJKMNP-Z2-9]{5}$/;

export class SalonRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.st = (await ctx.storage.get('state')) || null; });
    this.lastMsg = new Map();
  }

  async save() {
    this.st.expiry = Date.now() + EXPIRY_MS;
    await this.ctx.storage.put('state', this.st);
    await this.arm();
  }
  async arm() {
    const at = [this.st.expiry];
    if (this.st.proposal && this.st.proposal.state === 'pending') at.push(this.st.proposal.exp);
    await this.ctx.storage.setAlarm(Math.min(...at));
  }
  async alarm() {
    if (!this.st) return;
    const now = Date.now();
    if (now >= this.st.expiry) {
      for (const ws of this.ctx.getWebSockets()) try { ws.close(4004, 'expired'); } catch {}
      await this.ctx.storage.deleteAll(); this.st = null;
      return;
    }
    const p = this.st.proposal;
    if (p && p.state === 'pending' && now >= p.exp) { p.state = 'expired'; this.sys('expired', p.seat, p.game); await this.save(); this.broadcast(); return; }
    await this.arm();
  }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket attendu', { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  seatOf(ws) { return (ws.deserializeAttachment() || {}).seat ?? null; }
  connected(seat) { return this.ctx.getWebSockets().some(w => w.readyState === 1 && this.seatOf(w) === seat); }

  sys(ev, seat, game) {
    const st = this.st;
    st.seq++;
    st.chat.push({ id: st.seq, k: 'sys', ev, seat, game: game || null, ts: Date.now() });
    if (st.chat.length > MAX_CHAT) st.chat.splice(0, st.chat.length - MAX_CHAT);
  }

  view(seat) {
    const st = this.st, op = st.seats[1 - seat], p = st.proposal;
    const rel = s => (s === null ? null : s === seat ? 'me' : 'peer');
    return {
      t: 'salon', seat, code: st.code,
      peer: { present: !!op.token, connected: this.connected(1 - seat), left: !!op.left },
      meLeft: !!st.seats[seat].left,
      chat: st.chat.map(m => (m.k === 'sys' ? { id: m.id, k: 'sys', ev: m.ev, who: rel(m.seat), game: m.game, ts: m.ts }
        : { id: m.id, k: 'msg', who: rel(m.seat), text: m.text, ts: m.ts })),
      proposal: p ? { id: p.id, from: rel(p.seat), game: p.game, state: p.state, exp: p.exp, go: p.go || null } : null,
    };
  }

  broadcast() {
    if (!this.st) return;
    for (const ws of this.ctx.getWebSockets()) {
      const seat = this.seatOf(ws);
      if (seat === null || ws.readyState !== 1) continue;
      try { ws.send(JSON.stringify(this.view(seat))); } catch {}
    }
  }
  error(ws, code, text) { try { ws.send(JSON.stringify({ t: 'error', code, text })); } catch {} }

  async webSocketMessage(ws, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }

    if (m.t === 'hello') {
      const token = String(m.token || '').slice(0, 64), code = String(m.code || '').toUpperCase();
      if (!token) return;
      if (!this.st) {
        if (!CODE_RE.test(code)) return this.error(ws, 'gone', 'Salon introuvable.');
        this.st = { code, seq: 0, chat: [], proposal: null, cool: {}, expiry: Date.now() + EXPIRY_MS, seats: [{ token, left: false }, { token: null, left: false }] };
      }
      const st = this.st;
      let seat = st.seats.findIndex(s => s.token === token);
      if (seat < 0) {
        if (st.seats[1].token) return this.error(ws, 'full', 'Ce salon a déjà deux joueurs.');
        seat = 1; st.seats[1].token = token;
        this.sys('joined', 1);
      }
      for (const o of this.ctx.getWebSockets()) if (o !== ws && this.seatOf(o) === seat) try { o.close(4001, 'replaced'); } catch {}
      st.seats[seat].left = false;
      ws.serializeAttachment({ seat });
      await this.save();
      return this.broadcast();
    }

    const st = this.st;
    if (!st) return this.error(ws, 'gone', 'Salon introuvable.');
    const seat = this.seatOf(ws);
    if (seat === null) return;
    const me = st.seats[seat], op = st.seats[1 - seat];
    const now = Date.now();
    if (me.left && m.t !== 'leave') return;

    switch (m.t) {
      case 'chat': {
        const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
        if (!text || now - (this.lastMsg.get(seat) || 0) < 250) return;
        this.lastMsg.set(seat, now);
        st.seq++;
        st.chat.push({ id: st.seq, k: 'msg', seat, text, ts: now });
        if (st.chat.length > MAX_CHAT) st.chat.splice(0, st.chat.length - MAX_CHAT);
        break;
      }
      case 'propose': {
        const game = String(m.game || '');
        if (!GAMES.includes(game) || !op.token || op.left) return;
        const p = st.proposal;
        // Proposition identique de l'autre joueur en attente : on la considère acceptée.
        if (p && p.state === 'pending' && p.seat !== seat && p.game === game) { p.state = 'accepted'; this.sys('accepted', seat, game); break; }
        if (p && p.state === 'pending' && p.seat === seat) { this.sys('cancelled', seat, p.game); }
        const cd = st.cool[seat + ':' + game];
        if (cd && now < cd) return this.error(ws, 'cooldown', 'Patientez quelques secondes avant de reproposer.');
        st.proposal = { id: now.toString(36) + Math.random().toString(36).slice(2, 5), seat, game, state: 'pending', exp: now + PROPOSAL_MS };
        break;
      }
      case 'answer': {
        const p = st.proposal;
        if (!p || p.id !== m.id || p.state !== 'pending' || p.seat === seat) return;
        if (m.ok) { p.state = 'accepted'; this.sys('accepted', seat, p.game); }
        else { p.state = 'refused'; st.cool[p.seat + ':' + p.game] = now + COOLDOWN_MS; this.sys('refused', seat, p.game); }
        break;
      }
      case 'refuse': {            // refus d'une revanche proposée dans la partie elle-même
        if (!op.token || op.left) return;
        st.cool[(1 - seat) + ':rematch'] = now + COOLDOWN_MS;
        this.sys('refused', seat, 'rematch');
        break;
      }
      case 'cancel': {
        const p = st.proposal;
        if (!p || p.id !== m.id || p.seat !== seat || p.state !== 'pending') return;
        p.state = 'cancelled'; this.sys('cancelled', seat, p.game);
        break;
      }
      case 'go': {
        const p = st.proposal, code = String(m.code || '').toUpperCase();
        if (!p || p.id !== m.id || p.state !== 'accepted' || p.seat !== seat || !CODE_RE.test(code)) return;
        p.state = 'started'; p.go = code;
        this.sys('started', seat, p.game);
        break;
      }
      case 'leave':
        if (me.left) return;
        me.left = true;
        if (st.proposal && st.proposal.state === 'pending') st.proposal.state = 'cancelled';
        this.sys('left', seat);
        break;
      default:
        return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws) { ws.serializeAttachment({ seat: null }); this.broadcast(); }
  async webSocketError(ws) { ws.serializeAttachment({ seat: null }); this.broadcast(); }
}
