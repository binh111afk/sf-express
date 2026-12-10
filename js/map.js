"use strict";

const DUONG_DAN_BAN_DO = "assets/ban-do-thanh-pho.svg";
const BUOC_NHAY_ZOOM_NUT = 1.3;
const BUOC_NHAY_ZOOM_LAN_CHUOT = 1.2;
const ZOOM_KHI_MO_TRANG = 1.6;
const ZOOM_MIN = 1;
const ZOOM_MAX = 8;
const HANH_VI_CHUOT = 6;
//chuột di chuyển trên 6px là pan, dưới là bấm
const BIEN_KEO_TOI_DA = 80; // độ dài giới hạn bản đồ đc phép kéo thêm
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

let banDoSvg = null;
let mucZoom = 1;
let lechX = 0;
let lechY = 0;
let luotKeo = null;
let khoangCach2NgonCu = null;
let daGanSuKien = false;
let cheDoHienTai = "chonDiem";

const chonDiem = new Set();
const diemGiaoHang = new Map();
let soThuTuDiem = 0;
const trangThaiCanh = new Map();
const diemCham = new Map();

const oBando = document.getElementById("banDo");
const khungChua = document.getElementById("mapZoom");
const nutphongto = document.getElementById("phongto");
const nutthunho = document.getElementById("thunho");
const nutvekho = document.getElementById("vekho");

if (!oBando) {
    throw new Error("Không tìm thấy phần tử #banDo");
}

if (!khungChua) {
    throw new Error("Không tìm thấy phần tử #mapZoom");
}

function laydulieubando() {
    if (!window.BAN_DO) {
        throw new Error("Không tìm thấy dữ liệu BAN_DO");
    }


    return window.BAN_DO;
}

function timdulieukho() {
    const dulieu = laydulieubando();

    for (const node of dulieu.nodes) {
        if (node.type === "kho") {
            return node;
        }
    }

    throw new Error('Không tìm thấy node có type = "kho"');
}

function timPhanTuNode(id) {
    if (!banDoSvg) {
        return null;
    }

    return banDoSvg.querySelector(
        '[data-gid="' + id + '"]'
    );
}

async function napBanDo() {
    try {
        const phanhoi = await fetch(DUONG_DAN_BAN_DO);

        if (!phanhoi.ok) {
            throw new Error("Không tải được SVG: HTTP " + phanhoi.status);
        }

        const noidungsvg = await phanhoi.text();
        khungChua.innerHTML = noidungsvg;
        banDoSvg = khungChua.querySelector("svg");

        if (!banDoSvg) {
            throw new Error("Không tìm đc SVG");
        }

        const dulieukho = timdulieukho();
        const phanTuKho = timPhanTuNode(dulieukho.id);

        if (!phanTuKho) {
            throw new Error("Không tìm thấy dữ liệu trong SVG");
        }

        phanTuKho.classList.add("kho");
        anTatCaDiem();

        if (!daGanSuKien) {
            ganSuKien();
            daGanSuKien = true;
        }

        requestAnimationFrame(function () {
            dungvaokho();
        });
    } catch (loi) {
        khungChua.textContent = "Không tải được bản đồ: " + loi.message;
    }
}

function anTatCaDiem() {
    const dulieu = laydulieubando();
    const dulieukho = timdulieukho();

    for (const node of dulieu.nodes) {
        if (node.id === dulieukho.id) {
            continue;
        }

        const phanTuDiem = timPhanTuNode(node.id);

        if (!phanTuDiem) {
            continue;
        }

        phanTuDiem.classList.add("diem-an");

    }
}

function anDiem(id) {
    if (!banDoSvg || !diemGiaoHang.has(id)) {
        return false;
    }

    const ghim = banDoSvg.querySelector(
        '[data-delivery-id="' + id + '"]'
    );

    if (ghim) {
        ghim.remove();
    }

    chonDiem.delete(id);
    diemGiaoHang.delete(id);
    capNhatNhanCacGhim();

    // Chỉ báo thay đổi sau khi đã xóa cả ghim và dữ liệu của điểm.
    baothaydoi();

    return true;
}

function veLaiBanDo() {
    khungChua.style.transform = "translate(" + lechX + "px, " + lechY + "px) scale(" + mucZoom + ")";
}

function gioihankeochuot(hopbando) {
    const vien = BIEN_KEO_TOI_DA;
    /* chỗ này là công thức tính toán vị trí X tối thiểu mà bản đồ được phép kéo theo chiều ngang.
    Lấy chiều rộng của hộp chứa bản đồ trừ cho viền = 80 xong trừ cho rộng hộp nhân cho giá trị zoom là ra tọa độ
    tối thiểu được phép kéo thêm. Ví dụ ban đầu hộp rộng 800px, zoom lên x2 là ra 1600 thì viền là 80
    được phép kéo thêm 80 là X = -880 */
    const vitriXtoithieu = hopbando.width - hopbando.width * mucZoom - vien;
    const vitriYtoithieu = hopbando.height - hopbando.height * mucZoom - vien;

    if (lechX > vien) {
        lechX = vien;
    }

    if (lechX < vitriXtoithieu) {
        lechX = vitriXtoithieu;
    }

    if (lechY > vien) {
        lechY = vien;
    }

    if (lechY < vitriYtoithieu) {
        lechY = vitriYtoithieu;
    }
}

function gioihanZoom(giatri) {
    if (giatri < ZOOM_MIN) {
        return ZOOM_MIN;
    }

    if (giatri > ZOOM_MAX) {
        return ZOOM_MAX;
    }

    return giatri;
}

function zoom(heso, vitrichuotX, vitrichuotY) {
    const hopbando = oBando.getBoundingClientRect();

    /*Quy đổi tọa độ chuột trên màn hình để trước và sau zoom đều tính được*/
    if (vitrichuotX === undefined) {
        vitrichuotX = hopbando.left + hopbando.width / 2;
    }

    if (vitrichuotY === undefined) {
        vitrichuotY = hopbando.top + hopbando.height / 2;
    }

    /*Tọa độ chuột trước zoom, công thức thì giả sử gọi x là tọa độ gốc còn vị trí chuột hiện tại là X,
    L là chiều rộng mép trái, t là chiều rộng bị lệch thì X = sx + t + L. Đổi chiều thì được công thức như dưới*/
    const diembandoX = (vitrichuotX - hopbando.left - lechX) / mucZoom;
    const diembandoY = (vitrichuotY - hopbando.top - lechY) / mucZoom;

    mucZoom = gioihanZoom(mucZoom * heso);

    lechX = vitrichuotX - hopbando.left - diembandoX * mucZoom;
    lechY = vitrichuotY - hopbando.top - diembandoY * mucZoom;

    gioihankeochuot(hopbando);
    veLaiBanDo();
}

function dungvaokho(muczoommoi = ZOOM_KHI_MO_TRANG) {
    if (!banDoSvg) {
        return;
    }

    const dulieukho = timdulieukho();
    const hopbando = oBando.getBoundingClientRect();

    khungChua.classList.add("khong-hieu-ung");
    khungChua.style.transform = "none";
    mucZoom = 1;
    lechX = 0;
    lechY = 0;

    const diemKho = banDoSvg.createSVGPoint();
    diemKho.x = dulieukho.x;
    diemKho.y = dulieukho.y;

    const diemKhoTrenManHinh = diemKho.matrixTransform(banDoSvg.getScreenCTM());

    const khoX = diemKhoTrenManHinh.x - hopbando.left;
    const khoY = diemKhoTrenManHinh.y - hopbando.top;

    mucZoom = gioihanZoom(muczoommoi);
    lechX = hopbando.width / 2 - khoX * mucZoom;
    lechY = hopbando.height / 2 - khoY * mucZoom;

    gioihankeochuot(hopbando);
    veLaiBanDo();

    requestAnimationFrame(function () {
        khungChua.classList.remove("khong-hieu-ung");
    });
}

function doiSangToaDoSVG(clientX, clientY) {
    const diem = banDoSvg.createSVGPoint();
    diem.x = clientX;
    diem.y = clientY;

    return diem.matrixTransform(
        banDoSvg.getScreenCTM().inverse()
    );
}

function baothaydoi() {
    // Phần thiết lập có thể gán hàm cập nhật giao diện vào khiThayDoi.
    // Nếu chưa gán hàm thì bản đồ vẫn thêm và xóa điểm bình thường.
    if (window.BanDo && typeof window.BanDo.khiThayDoi === "function") {
        window.BanDo.khiThayDoi();
    }
}

function taoPhanTuSvg(tenThe, thuocTinh) {
    const phanTu = document.createElementNS(SVG_NAMESPACE, tenThe);

    Object.keys(thuocTinh).forEach(function (khoa) {
        phanTu.setAttribute(khoa, String(thuocTinh[khoa]));
    });

    return phanTu;
}

function capNhatNhanCacGhim() {
    if (!banDoSvg) {
        return;
    }

    let thuTu = 0;

    for (const id of chonDiem) {
        const diem = diemGiaoHang.get(id);
        const ghim = banDoSvg.querySelector('[data-delivery-id="' + id + '"]');

        if (!diem || !ghim) {
            continue;
        }

        thuTu++;

        const tenHienThi = diem.ten ? diem.ten : "Điểm " + id.replace("giao-", "");
        const nhanDayDu = thuTu + ". " + tenHienThi;

        const tieuDe = ghim.querySelector("title");
        if (tieuDe) {
            tieuDe.textContent = nhanDayDu;
        }

        const soEl = ghim.querySelector(".ghim-so");
        if (soEl) {
            soEl.textContent = String(thuTu);
        }

        const chuEl = ghim.querySelector(".nhan-ghim-chu");
        const nenEl = ghim.querySelector(".nhan-ghim-nen");

        if (chuEl && nenEl) {
            chuEl.textContent = nhanDayDu;

            let rong = nhanDayDu.length * 7.5 + 18;
            try {
                const doDai = chuEl.getComputedTextLength();
                if (doDai > 0) {
                    rong = doDai + 18;
                }
            } catch (loi) {
                /* Giữ kích thước ước lượng nếu SVG chưa hiển thị layout. */
            }

            nenEl.setAttribute("x", String(-rong / 2));
            nenEl.setAttribute("width", String(rong));
        }
    }
}

function noiBatDiem(id, bat) {
    if (!banDoSvg) {
        return;
    }

    const ghim = banDoSvg.querySelector('[data-delivery-id="' + id + '"]');

    if (!ghim) {
        return;
    }

    ghim.classList.toggle("dang-noi-bat", Boolean(bat));

    if (bat && ghim.parentNode === banDoSvg) {
        banDoSvg.appendChild(ghim);
    }
}

function taodiemgiaohang(x, y, diaDiemMacDinh) {
    if (!banDoSvg) {
        return false;
    }

    const khung = banDoSvg.viewBox.baseVal;

    const trai = khung.x;
    const phai = khung.x + khung.width;
    const tren = khung.y;
    const duoi = khung.y + khung.height;

    if (x < trai || x > phai || y < tren || y > duoi) {
        return false;
    }

    const diem = banDoSvg.createSVGPoint();
    diem.x = x;
    diem.y = y;

    const cacDuong = banDoSvg.querySelectorAll("#layerCasing > path");

    for (const duong of cacDuong) {
        if (duong.isPointInStroke(diem)) {
            return false;
        }
    }

    soThuTuDiem++;
    const id = "giao-" + soThuTuDiem;
    const diemMoi = { x: x, y: y };

    // Đúp chuột chỉ truyền x và y nên không có thông tin địa điểm mặc định.
    // Nếu chọn địa điểm có sẵn, lưu thêm tên và ID trước khi báo thay đổi.
    if (diaDiemMacDinh) {
        diemMoi.diaDiemId = diaDiemMacDinh.id;
        diemMoi.ten = diaDiemMacDinh.ten;
    }

    diemGiaoHang.set(id, diemMoi);
    chonDiem.add(id);

    const ghim = taoPhanTuSvg("g", {
        "class": "ghim-diem",
        "data-delivery-id": id,
        "transform": "translate(" + x + "," + y + ")"
    });

    const tieuDe = document.createElementNS(SVG_NAMESPACE, "title");
    ghim.appendChild(tieuDe);

    const noiDung = taoPhanTuSvg("g", { "class": "ghim-noi-dung" });

    const iconSvg = taoPhanTuSvg("svg", {
        x: -25,
        y: -25,
        width: 50,
        height: 50,
        viewBox: "0 0 48 48"
    });

    iconSvg.appendChild(taoPhanTuSvg("path", {
        "class": "ghim-giot-nuoc",
        "d": "M24,1.32c-9.92,0-18,7.8-18,17.38A16.83,16.83,0,0,0,9.57,29.09l12.84,16.8a2,2,0,0,0,3.18,0l12.84-16.8A16.84,16.84,0,0,0,42,18.7C42,9.12,33.92,1.32,24,1.32Z",
        "fill": "#ec5044",
        "stroke": "#fffef9",
        "stroke-width": "2.2"
    }));

    iconSvg.appendChild(taoPhanTuSvg("circle", {
        cx: 24,
        cy: 18.5,
        r: 10.5,
        fill: "#fffef9"
    }));

    const soText = taoPhanTuSvg("text", {
        "class": "ghim-so",
        "x": 24,
        "y": 19,
        "text-anchor": "middle",
        "dominant-baseline": "central"
    });
    iconSvg.appendChild(soText);

    noiDung.appendChild(iconSvg);

    const viTriNhanY = y < tren + 45 ? 38 : -34;
    const nhan = taoPhanTuSvg("g", {
        "class": "nhan-ghim",
        "transform": "translate(0," + viTriNhanY + ")"
    });

    nhan.appendChild(taoPhanTuSvg("rect", {
        "class": "nhan-ghim-nen",
        "x": -30,
        "y": -11,
        "width": 60,
        "height": 22,
        "rx": 5
    }));

    const chuNhan = taoPhanTuSvg("text", {
        "class": "nhan-ghim-chu",
        "x": 0,
        "y": 0,
        "text-anchor": "middle",
        "dominant-baseline": "central"
    });
    nhan.appendChild(chuNhan);

    ghim.appendChild(noiDung);
    ghim.appendChild(nhan);
    banDoSvg.appendChild(ghim);

    capNhatNhanCacGhim();

    // Lúc này dữ liệu đã đủ và ghim đã xuất hiện trên bản đồ.
    baothaydoi();

    return id;
}

// Danh mục địa điểm có sẵn để phần thiết lập dựng danh sách lựa chọn.
function layDiaDiemMacDinh() {
    return (laydulieubando().diaDiemMacDinh || []).map(function (diem) {
        return { ...diem };
    });
}

function themDiaDiemMacDinh(idDiaDiem) {
    const diaDiem = layDiaDiemMacDinh().find(function (diem) {
        return diem.id === idDiaDiem;
    });

    if (!diaDiem) {
        return false;
    }

    for (const [id, diem] of diemGiaoHang) {
        if (diem.diaDiemId === idDiaDiem) {
            return id;
        }
    }

    // Truyền cả địa điểm để hàm tạo điểm lưu đủ thông tin và chỉ báo một lần.
    const id = taodiemgiaohang(diaDiem.x, diaDiem.y, diaDiem);

    return id;
}

function layThongSo2Ngon() {
    if (diemCham.size < 2) {
        return null;
    }

    const boLap = diemCham.values();
    const diem1 = boLap.next().value;
    const diem2 = boLap.next().value;

    return {
        khoangCach: Math.hypot(diem1.x - diem2.x, diem1.y - diem2.y),
        trungDiemX: (diem1.x + diem2.x) / 2,
        trungDiemY: (diem1.y + diem2.y) / 2
    };
}

function batDauKeo(e) {
    if (!oBando.contains(e.target)) {
        return;
    }

    if (e.pointerType === "mouse" && e.button !== 0) {
        return;
    }

    if (e.target.closest(".dieukhien")) {
        return;
    }

    diemCham.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (diemCham.size === 2) {
        const thongSo = layThongSo2Ngon();
        luotKeo = null;
        khoangCach2NgonCu = thongSo ? thongSo.khoangCach : null;
        oBando.classList.remove("dang-keo");
        khungChua.classList.add("khong-hieu-ung");
        return;
    }

    if (diemCham.size === 1 && luotKeo === null) {
        luotKeo = {
            id: e.pointerId,
            xCu: e.clientX,
            yCu: e.clientY,
            daDiChuyen: 0
        };

        oBando.classList.add("dang-keo");
        khungChua.classList.add("khong-hieu-ung");
    }
}

function dangKeoBanDo(e) {
    if (!diemCham.has(e.pointerId)) {
        return;
    }

    diemCham.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (diemCham.size === 2) {
        const thongSo = layThongSo2Ngon();

        if (thongSo && khoangCach2NgonCu > 0 && thongSo.khoangCach > 0) {
            const heSo = thongSo.khoangCach / khoangCach2NgonCu;
            zoom(heSo, thongSo.trungDiemX, thongSo.trungDiemY);
        }

        khoangCach2NgonCu = thongSo ? thongSo.khoangCach : null;
        return;
    }

    if (!luotKeo || e.pointerId !== luotKeo.id) {
        return;
    }

    const dx = e.clientX - luotKeo.xCu;
    const dy = e.clientY - luotKeo.yCu;

    lechX += dx;
    lechY += dy;
    luotKeo.xCu = e.clientX;
    luotKeo.yCu = e.clientY;
    luotKeo.daDiChuyen += Math.abs(dx) + Math.abs(dy);

    gioihankeochuot(oBando.getBoundingClientRect());
    veLaiBanDo();
}

function donTrangThaiKeo() {
    oBando.classList.remove("dang-keo");
    khungChua.classList.remove("khong-hieu-ung");
}

function ketThucKeo(e) {
    diemCham.delete(e.pointerId);

    if (diemCham.size < 2) {
        khoangCach2NgonCu = null;
    }

    if (diemCham.size === 0) {
        donTrangThaiKeo();
    }

    if (!luotKeo || e.pointerId !== luotKeo.id) {
        return;
    }

    luotKeo = null;
    donTrangThaiKeo();

}

function huyKeo(e) {
    if (e && e.pointerId !== undefined) {
        diemCham.delete(e.pointerId);
    } else {
        diemCham.clear();
    }

    if (diemCham.size < 2) {
        khoangCach2NgonCu = null;
    }

    luotKeo = null;

    if (diemCham.size === 0) {
        donTrangThaiKeo();
    }
}

function ganSuKien() {
    if (nutphongto) {
        nutphongto.addEventListener("click", function () {
            zoom(BUOC_NHAY_ZOOM_NUT);
        });
    }

    if (nutthunho) {
        nutthunho.addEventListener("click", function () {
            zoom(1 / BUOC_NHAY_ZOOM_NUT);
        });
    }

    if (nutvekho) {
        nutvekho.addEventListener("click", function () {
            dungvaokho();
        });
    }

    oBando.addEventListener("wheel", function (e) {
        if (e.target.closest(".dieukhien")) {
            return;
        }

        e.preventDefault();

        const heso = e.deltaY < 0 ? BUOC_NHAY_ZOOM_LAN_CHUOT : 1 / BUOC_NHAY_ZOOM_LAN_CHUOT;

        zoom(heso, e.clientX, e.clientY);
    }, { passive: false });

    oBando.addEventListener("dblclick", function (e) {
        if (!banDoSvg || e.target.closest(".dieukhien")) {
            return;
        }

        const diem = doiSangToaDoSVG(e.clientX, e.clientY);
        taodiemgiaohang(diem.x, diem.y);
    });

    window.addEventListener("pointerdown", batDauKeo);
    window.addEventListener("pointermove", dangKeoBanDo);
    window.addEventListener("pointerup", ketThucKeo);
    window.addEventListener("pointercancel", huyKeo);
    window.addEventListener("resize", function () {
        gioihankeochuot(oBando.getBoundingClientRect());
        veLaiBanDo();
    });
}

function layDanhSachDiemChon() {
    return Array.from(chonDiem);
}

function layDanhSachDiemGiaoHang() {
    const danhSach = [];

    // chonDiem giữ các ID, còn diemGiaoHang giữ tọa độ ứng với từng ID.
    for (const id of chonDiem) {
        const diem = diemGiaoHang.get(id);

        if (!diem) {
            continue;
        }

        // Tạo object mới để bên nhận sửa dữ liệu mà không làm đổi điểm gốc.
        const thongTinDiem = {
            id: id,
            x: diem.x,
            y: diem.y
        };

        // Điểm tạo bằng đúp chuột không có hai thông tin này.
        if (diem.ten !== undefined) {
            thongTinDiem.ten = diem.ten;
        }

        if (diem.diaDiemId !== undefined) {
            thongTinDiem.diaDiemId = diem.diaDiemId;
        }

        danhSach.push(thongTinDiem);
    }

    return danhSach;
}

function layDanhSachCanh() {
    const dulieu = laydulieubando();
    return dulieu.edges || [];
}

function datCheDo(cheDoMoi) {
    const cacCheDo = ["chonDiem", "chan", "ngap"];

    if (!cacCheDo.includes(cheDoMoi)) {
        throw new Error("Chế độ không hợp lệ");
    }

    cheDoHienTai = cheDoMoi;
}

function datTrangThaiCanh(idCanh, loai) {
    if (loai !== "chan" && loai !== "ngap") {
        throw new Error("Loại trạng thái cạnh không hợp lệ");
    }

    trangThaiCanh.set(idCanh, loai);
}

function xoaTrangThaiCanh(idCanh) {
    trangThaiCanh.delete(idCanh);
}

function layTrangThaiCanh() {
    return new Map(trangThaiCanh);
}

function veDuongDi(danhSachId) {
    if (!banDoSvg) {
        return;
    }

    let lopDuong = banDoSvg.querySelector("#lopDuongDi");

    if (!lopDuong) {
        lopDuong = document.createElementNS(SVG_NAMESPACE, "g");
        lopDuong.id = "lopDuongDi";
        banDoSvg.appendChild(lopDuong);
    }

    lopDuong.replaceChildren();

    if (!Array.isArray(danhSachId) || danhSachId.length < 2) {
        return;
    }

    const cacDiem = danhSachId
        .map(function (id) {
            return laydulieubando().nodes.find(function (node) {
                return node.id === id;
            });
        })
        .filter(Boolean);

    if (cacDiem.length < 2) {
        return;
    }

    const duong = document.createElementNS(SVG_NAMESPACE, "polyline");

    duong.setAttribute(
        "points",
        cacDiem.map(function (diem) {
            return diem.x + "," + diem.y;
        }).join(" ")
    );

    duong.setAttribute("class", "duong-di");
    lopDuong.appendChild(duong);
}

function xoaDuongDi() {
    const lopDuong = banDoSvg && banDoSvg.querySelector("#lopDuongDi");

    if (lopDuong) {
        lopDuong.replaceChildren();
    }
}

window.BanDo = {
    layDiaDiemMacDinh: layDiaDiemMacDinh,
    themDiaDiemMacDinh: themDiaDiemMacDinh,
    layDanhSachDiem: layDanhSachDiemChon,
    layDanhSachDiemChon: layDanhSachDiemChon,
    layDanhSachDiemGiaoHang: layDanhSachDiemGiaoHang,
    layDuLieu: laydulieubando,
    layDanhSachCanh: layDanhSachCanh,
    layTrangThaiCanh: layTrangThaiCanh,
    datCheDo: datCheDo,
    datTrangThaiCanh: datTrangThaiCanh,
    xoaTrangThaiCanh: xoaTrangThaiCanh,
    anDiem: anDiem,
    noiBatDiem: noiBatDiem,
    dungVaoKho: dungvaokho,
    napBanDo: napBanDo,
    veDuongDi: veDuongDi,
    xoaDuongDi: xoaDuongDi,
    layMucZoom: function () {
        return mucZoom;
    },
    khiThayDoi: null
};

napBanDo();
