import { expect, test } from "bun:test";
import { takePart } from "../check-part";

const routes = ["a", "b", "c", "d", "e", "f", "g"];

test("the parts of a list hold every item exactly once", () => {
  expect(takePart(routes, "1/3")).toEqual(["a", "d", "g"]);
  expect(takePart(routes, "2/3")).toEqual(["b", "e"]);
  expect(takePart(routes, "3/3")).toEqual(["c", "f"]);
});

test("without a part, the whole list is checked", () => {
  expect(takePart(routes, undefined)).toEqual(routes);
  expect(takePart(routes, "1/1")).toEqual(routes);
});

test("a part that checks nothing or names no share fails", () => {
  expect(() => takePart(["a"], "2/2")).toThrow("Empty check part");
  for (const part of ["", "0/2", "3/2", "1", "a/b", "1/2/3"]) {
    expect(() => takePart(routes, part)).toThrow("Invalid check part");
  }
});
