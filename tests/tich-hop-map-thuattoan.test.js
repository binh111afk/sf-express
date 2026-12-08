"use strict";

// Chạy: node tests/tich-hop-map-thuattoan.test.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const cacGhim = new Map();
let diemNamTrenDuong = false;

// Mô phỏng các thao tác SVG để kiểm tra API mà không cần mở trình duyệt.
const svg = {
    viewBox: { baseVal: { x: -422, y: -532, width: 3077.29, height: 2394.25 } },
    createSVGPoint: function () { return {}; },
    querySelectorAll: function () {
        return [{ isPointInStroke: function () { return diemNamTrenDuong; } }];
    },
    querySelector: function (selector) {
        const id = selector.match(/data-delivery-id="([^"]+)"/)[1];
        return cacGhim.get(id);
    },
    appendChild: function (ghim) {
        cacGhim.set(ghim.thuocTinh["data-delivery-id"], ghim);
    }
};

const context = vm.createContext({
    window: {},
    svg: svg,
    document: {
        getElementById: function () { return {}; },
        createElementNS: function () {
            return {
                thuocTinh: {},
                setAttribute: function (ten, giaTri) { this.thuocTinh[ten] = giaTri; },
                remove: function () { cacGhim.delete(this.thuocTinh["data-delivery-id"]); }
            };
        }
    }
});

for (const file of ["data/ban-do.js", "js/dothi.js", "js/thuattoan.js", "js/map.js"]) {
    let code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    // Không tải SVG bằng fetch trong bài kiểm tra này.
    if (file === "js/map.js") {
        code = code.replace(/napBanDo\(\);\s*$/, "");
    }
    vm.runInContext(code, context);
}
vm.runInContext("banDoSvg = svg", context);

const banDo = context.window.BanDo;
const thuatToan = context.window.Thuattoan;
let soLanBao = 0;
banDo.khiThayDoi = function () {
    soLanBao++;
    assert.equal(banDo.layDanhSachDiemGiaoHang().length, cacGhim.size);
};

const idTuChon = vm.runInContext("taodiemgiaohang(941, 1469)", context);
assert.equal(typeof idTuChon, "string");
assert.equal(soLanBao, 1);

const idCaPhe = banDo.themDiaDiemMacDinh("ca-phe-lan-anh");
assert.equal(typeof idCaPhe, "string");
assert.equal(soLanBao, 2);
assert.equal(banDo.layDanhSachDiemGiaoHang()[1].ten, "Cà phê Lan Anh");
assert.equal(banDo.themDiaDiemMacDinh("ca-phe-lan-anh"), idCaPhe);
assert.equal(soLanBao, 2);

// Danh sách trả ra là bản sao, không cho phần thiết lập sửa nhầm dữ liệu gốc.
const banSao = banDo.layDanhSachDiemGiaoHang();
banSao[0].x = -999;
assert.equal(banDo.layDanhSachDiemGiaoHang()[0].x, 941);

const duLieu = banDo.layDuLieu();
const duLieuGoc = JSON.stringify(duLieu);
const kho = duLieu.nodes.find(function (nut) { return nut.type === "kho"; });
const ketQua = thuatToan.timLoTrinh(duLieu, kho.id, banDo.layDanhSachDiemGiaoHang(), {
    quayVe: true
});
assert(ketQua.ok);
assert.equal(ketQua.khongToiDuoc.length, 0);
assert.equal(ketQua.khuc.length, 3);
assert.equal(ketQua.khuc[2].den, kho.id);
assert.equal(JSON.stringify(duLieu), duLieuGoc);

const diemVe = context.window.DoThi.diemTheoLoTrinh(ketQua.duLieu, ketQua.khuc[0].duong);
assert(diemVe.length >= 2);

diemNamTrenDuong = true;
assert.equal(vm.runInContext("taodiemgiaohang(500, 120)", context), false);
assert.equal(soLanBao, 2);
diemNamTrenDuong = false;

assert(banDo.anDiem(idTuChon));
assert.equal(soLanBao, 3);
assert.equal(banDo.anDiem(idTuChon), false);
assert.equal(soLanBao, 3);
assert(banDo.anDiem(idCaPhe));
assert.notEqual(banDo.themDiaDiemMacDinh("ca-phe-lan-anh"), idCaPhe);

console.log("PASS: tạo ghim, API tọa độ, thông báo thay đổi, giao nhiều điểm, quay về Kho, dữ liệu vẽ tuyến và hủy điểm.");
