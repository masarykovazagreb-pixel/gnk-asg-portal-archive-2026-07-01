// Zamjena za modul 'cloudflare:email' kako bi se Workerov src mogao učitati u običnom Nodeu.
export class EmailMessage {
  constructor(from, to, raw) { this.from = from; this.to = to; this.raw = raw }
}
