"use strict";

// Chạy: node tests/ban-do.test.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({ window: {} });
for (const file of ["data/ban-do.js", "js/dothi.js", "js/thuattoan.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
}

const data = context.window.BAN_DO;
const algorithm = context.window.Thuattoan;
const nodeIds = new Set(data.nodes.map(node => node.id));
const edgeIds = new Set();
const pairs = new Set();
assert.equal(nodeIds.size, data.nodes.length);
for (const edge of data.edges) {
    assert(nodeIds.has(edge.a) && nodeIds.has(edge.b), edge.id);
    assert(edge.a !== edge.b && Number.isFinite(edge.km) && edge.km > 0, edge.id);
    const pair = [edge.a, edge.b].sort().join("|");
    assert(!pairs.has(pair), "Cạnh trùng: " + pair);
    assert(!edgeIds.has(edge.id), "ID trùng: " + edge.id);
    pairs.add(pair);
    edgeIds.add(edge.id);
}

// Hai nét Trần Phú cùng gặp đường G2–I2 tại một ngã tư.
const neighbors = data.edges.filter(edge => edge.a === "X4" || edge.b === "X4")
    .map(edge => edge.a === "X4" ? edge.b : edge.a).sort();
assert.deepEqual(Array.from(neighbors), ["G2", "I2", "M4", "X3"]);
assert(!nodeIds.has("J2"));

// Marker SVG phải khớp data để anTatCaDiem() ẩn hết các nút khi mở trang.
const svg = fs.readFileSync(path.join(__dirname, "..", "assets/ban-do-thanh-pho.svg"), "utf8");
const markers = Array.from(svg.matchAll(/<g\b[^>]*data-gid="([^"]+)"[^>]*>/g));
assert.equal(markers.length, nodeIds.size);
assert.equal(new Set(markers.map(match => match[1])).size, nodeIds.size);
for (const marker of markers) {
    assert(nodeIds.has(marker[1]), "Marker không có trong data: " + marker[1]);
}
const intersectionMarker = markers.find(marker => marker[1] === "X4");
const coordinates = intersectionMarker[0].match(/translate\(([^,]+),([^\)]+)\)/);
const intersection = data.nodes.find(node => node.id === "X4");
assert.equal(Number(coordinates[1]), intersection.x);
assert.equal(Number(coordinates[2]), intersection.y);
const metadata = svg.match(/<metadata\b[^>]*>([\s\S]*?)<\/metadata>/)[1];
// Chỉ đọc các gnode; metadata cũ có nhãn đường được xuống dòng giữa chuỗi.
const savedNodes = Array.from(metadata.matchAll(/\{[^{}]*"type":"gnode"[^{}]*\}/g), match => JSON.parse(match[0]));
const savedIntersection = savedNodes.find(item => item.gid === "X4");
assert(savedIntersection);
assert.equal(savedIntersection.x, intersection.x);
assert.equal(savedIntersection.y, intersection.y);
assert(!savedNodes.some(item => item.gid === "J2"));

const km = id => data.edges.find(edge => edge.id === id).km;
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-9);
// Trọng số gốc giữ nguyên; chia theo tỷ lệ chiều dài dọc path SVG.
near(km("G2-X4") + km("I2-X4"), 1);
near(km("M4-X4") + km("X3-X4"), 0.2);

const route = algorithm.timDuongNgan(data, "G2", "X3");
assert(route.ok);
assert.deepEqual(Array.from(route.duong), ["G2", "X4", "X3"]);
near(route.km, 0.5793);
const reverse = algorithm.timDuongNgan(data, "X3", "G2");
assert(reverse.ok);
near(reverse.km, route.km);

const detour = algorithm.timDuongNgan(data, "G2", "X3", {
    canhBiChan: new Set(["X3-X4"])
});
assert(detour.ok && detour.km > route.km);
for (let i = 1; i < detour.duong.length; i++) {
    assert.notEqual([detour.duong[i - 1], detour.duong[i]].sort().join("|"), "X3|X4");
}
const deliveries = algorithm.timLoTrinh(data, "G2", ["X3", "M4"]);
assert(deliveries.ok && deliveries.khongToiDuoc.length === 0);
assert.equal(deliveries.khuc.length, 2);

console.log("PASS: dữ liệu hợp lệ, ngã tư X4, tổng trọng số, rẽ tại Trần Phú, tránh cạnh bị chặn và giao nhiều điểm.");
