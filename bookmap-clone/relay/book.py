"""Order book rebuilt from CME MBO (market-by-order) messages."""
from collections import defaultdict

PX_SCALE = 1e9  # Databento fixed-point prices


class Book:
    def __init__(self):
        self.orders = {}  # order_id -> [side, price, size]
        self.levels = {"B": defaultdict(int), "A": defaultdict(int)}

    def clear(self):
        self.orders.clear()
        self.levels["B"].clear()
        self.levels["A"].clear()

    def _add_level(self, side, px, sz):
        lv = self.levels[side]
        lv[px] += sz
        if lv[px] <= 0:
            del lv[px]

    def apply(self, action, order_id, side, px, size):
        """Apply one MBO event. Trades ('T') and fills ('F') leave the book to the
        cancel/modify that follows them, as in the exchange feed."""
        if action == "R":
            self.clear()
        elif action == "A" and side in ("B", "A"):
            self.orders[order_id] = [side, px, size]
            self._add_level(side, px, size)
        elif action == "C":
            o = self.orders.get(order_id)
            if o:
                take = min(size, o[2])
                o[2] -= take
                self._add_level(o[0], o[1], -take)
                if o[2] <= 0:
                    del self.orders[order_id]
        elif action == "M":
            o = self.orders.get(order_id)
            if o:
                self._add_level(o[0], o[1], -o[2])
                o[1], o[2] = px, size
                self._add_level(o[0], px, size)
            elif side in ("B", "A"):
                self.apply("A", order_id, side, px, size)

    def snapshot(self, depth=500):
        bids = sorted(self.levels["B"].items(), reverse=True)[:depth]
        asks = sorted(self.levels["A"].items())[:depth]
        f = lambda rows: [[p / PX_SCALE, s] for p, s in rows]
        return {"type": "book", "bids": f(bids), "asks": f(asks)}
