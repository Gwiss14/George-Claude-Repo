import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
from book import Book, PX_SCALE

P = lambda x: int(x * PX_SCALE)

def test_add_cancel_modify_clear():
    b = Book()
    b.apply("A", 1, "B", P(6000.00), 10)
    b.apply("A", 2, "B", P(6000.00), 5)
    b.apply("A", 3, "A", P(6000.25), 7)
    s = b.snapshot()
    assert s["bids"] == [[6000.0, 15]] and s["asks"] == [[6000.25, 7]]
    b.apply("C", 1, "B", P(6000.00), 4)             # partial cancel
    assert b.snapshot()["bids"] == [[6000.0, 11]]
    b.apply("M", 2, "B", P(5999.75), 8)             # modify moves price
    assert b.snapshot()["bids"] == [[6000.0, 6], [5999.75, 8]]
    b.apply("T", 3, "A", P(6000.25), 3)             # trade alone leaves book untouched
    assert b.snapshot()["asks"] == [[6000.25, 7]]
    b.apply("C", 3, "A", P(6000.25), 7)
    assert b.snapshot()["asks"] == []
    b.apply("R", 0, "N", 0, 0)
    assert b.snapshot()["bids"] == []

def test_sorted_and_depth():
    b = Book()
    for i in range(10):
        b.apply("A", i, "B", P(100 - i * 0.25), 1)
        b.apply("A", 100 + i, "A", P(100.25 + i * 0.25), 1)
    s = b.snapshot(depth=3)
    assert [r[0] for r in s["bids"]] == [100.0, 99.75, 99.5]
    assert [r[0] for r in s["asks"]] == [100.25, 100.5, 100.75]
