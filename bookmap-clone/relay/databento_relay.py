#!/usr/bin/env python3
"""Stream live CME futures depth and trades from Databento to the terminal.

    export DATABENTO_API_KEY=db-...
    python databento_relay.py --symbol ES.c.0          # front-month E-mini S&P
    # then in the terminal: "Custom WebSocket bridge", ws://localhost:8765, tick 0.25

Needs a Databento account with CME Globex (GLBX.MDP3) live access.
"""
import argparse, asyncio, json, os
import databento as db
import websockets
from book import Book, PX_SCALE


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
    p.add_argument("--symbol", default="ES.c.0")
    p.add_argument("--stype", default="continuous")
    p.add_argument("--dataset", default="GLBX.MDP3")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8765)
    p.add_argument("--depth", type=int, default=500)
    p.add_argument("--interval", type=float, default=0.1)
    asyncio.run(main(p.parse_args()))
