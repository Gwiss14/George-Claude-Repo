#!/usr/bin/env python3
"""Stream live CME futures depth and trades from Databento to the terminal.

    export DATABENTO_API_KEY=db-...
    python databento_relay.py --symbol ES.c.0          # front-month E-mini S&P
    # then in the terminal: "Custom WebSocket bridge", ws://localhost:8765, tick 0.25

    python databento_relay.py --market stocks --symbol AAPL   # port 8766, tick 0.01

Needs Databento live access to the dataset: GLBX.MDP3 for CME futures, XNAS.ITCH for
Nasdaq stocks, ARCX.PILLAR for NYSE Arca ETFs such as SPY.
"""
import argparse, asyncio, json, os
import databento as db
import websockets
from book import Book, PX_SCALE


ARCA = {"SPY", "DIA", "GLD", "USO", "TLT"}  # a default guess; override with --dataset


async def main(a):
    key = os.environ.get("DATABENTO_API_KEY")
    if not key:
        raise SystemExit("Set DATABENTO_API_KEY")
    book, clients = Book(), set()

    async def handler(ws):
        clients.add(ws)
        try:
            await ws.wait_closed()
        finally:
            clients.discard(ws)

    async def broadcast(msg):
        if clients:
            websockets.broadcast(clients, json.dumps(msg))

    async def publisher():
        while True:
            await asyncio.sleep(a.interval)
            await broadcast(book.snapshot(a.depth))

    live = db.Live(key=key)
    live.subscribe(dataset=a.dataset, schema="mbo", symbols=a.symbol, stype_in=a.stype, snapshot=True)

    async def pump():
        async for rec in live:
            if not isinstance(rec, db.MBOMsg):
                continue
            act, side = rec.action, rec.side
            if act == "T":
                if side in ("A", "B"):  # side = aggressor
                    await broadcast({"type": "trade", "price": rec.price / PX_SCALE,
                                     "size": rec.size, "side": "buy" if side == "B" else "sell"})
            else:
                book.apply(act, rec.order_id, side, rec.price, rec.size)

    async with websockets.serve(handler, a.host, a.port):
        print(f"relay on ws://{a.host}:{a.port}  ({a.symbol}, {a.dataset})")
        await asyncio.gather(pump(), publisher())


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--market", choices=["futures", "stocks"], default="futures")
    p.add_argument("--symbol")
    p.add_argument("--stype")
    p.add_argument("--dataset")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int)
    p.add_argument("--depth", type=int, default=500)
    p.add_argument("--interval", type=float, default=0.1)
    a = p.parse_args()
    if a.market == "stocks":
        if not a.symbol:
            raise SystemExit("--symbol is required for stocks, e.g. --symbol AAPL")
        # Nasdaq-listed names use Nasdaq TotalView-ITCH; NYSE Arca ETFs such as SPY use Arca.
        a.dataset = a.dataset or ("ARCX.PILLAR" if a.symbol.upper() in ARCA else "XNAS.ITCH")
        a.stype, a.port = a.stype or "raw_symbol", a.port or 8766
    else:
        a.symbol, a.dataset = a.symbol or "ES.c.0", a.dataset or "GLBX.MDP3"
        a.stype, a.port = a.stype or "continuous", a.port or 8765
    asyncio.run(main(a))
