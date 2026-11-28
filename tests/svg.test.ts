import { describe, expect, it } from "vitest";
import { addChild, addLink, createMap } from "../src/core/map";
import { DARK, toSVG } from "../src/core/svg";

describe("svg export", () => {
  it("renders every node and edge as well-formed SVG", () => {
    let map = createMap("Root");
    const a = addChild(map, map.rootId, "Alpha");
    const b = addChild(a.map, map.rootId, "Beta");
    map = addLink(b.map, a.id, b.id);
    const svg = toSVG(map);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.querySelectorAll("rect")).toHaveLength(4); // background + 3 nodes
    expect(doc.querySelectorAll("path")).toHaveLength(3); // 2 edges + 1 cross-link
    expect(svg).toContain(">Alpha<");
  });

  it("escapes user text", () => {
    const root = createMap('Tom & "Jerry" <b>');
    const svg = toSVG(addChild(root, root.rootId, "<script>alert(1)</script>").map);
    expect(svg).toContain("Tom &amp; &quot;Jerry&quot; &lt;b&gt;");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).not.toContain("<script>");
  });

  it("supports themes", () => {
    expect(toSVG(createMap("x"), DARK)).toContain(DARK.background);
  });
});
