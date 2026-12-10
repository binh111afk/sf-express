"use strict";

/*
 * {
 *   ok: true,
 *   khuc: [{ tu, den, duong: [...], km }], 
 *   tongKm: 12.3,                           
 *   khongToiDuoc: ["giao-2"],
 *   duLieu: { nodes, edges }       
 * }
 */
(function () {

    const VAN_TOC_KM_H = 30;
    const SVG_NS = "http://www.w3.org/2000/svg";

    let banDoDuong = null;
    let diemTuyenHienTai = null;
    let duLieuMoRong = null;
    let canhMoRong = null;
    let tenTheoMa = new Map();

    const oQuangDuong = document.getElementById("kqQuangDuong");
    const oThoiGian = document.getElementById("kqThoiGian");
    const oVanToc = document.getElementById("kqVanToc");
    const oThuTu = document.getElementById("kqThuTu");
    const oCanhBao = document.getElementById("kqCanhBao");


    // dịnh dạng
    function dinhDangKm(km) {
        return (Math.round(km * 10) / 10).toFixed(1).replace(".", ",") + " km";
    }

    function dinhDangThoiGian(phut) {
        if (phut < 1) {
            return "< 1 phút";
        }

        const lamTron = Math.round(phut);

        if (lamTron < 60) {
            return lamTron + " phút";
        }

        const gio = Math.floor(lamTron / 60);
        const conLai = lamTron % 60;

        return conLai === 0 ? gio + " giờ" : gio + " giờ " + conLai + " phút";
    }

    //  tên địa điểm nếu có, không thì giữ nguyên mã
    function tenDiem(ma) {
        return tenTheoMa.get(ma) || ma.replace("giao-", "Điểm ");
    }

    // Lấy tên các điểm đến từ phần thiết lập 
    function layBangTen() {
        const bang = new Map();

        window.BanDo.layDanhSachDiemGiaoHang().forEach(function (diem) {
            if (diem.ten) {
                bang.set(diem.id, diem.ten);
            }
        });

        return bang;
    }

    function xoaNoiDung() {
        oQuangDuong.textContent = "—";
        oThoiGian.textContent = "—";
        oVanToc.textContent = VAN_TOC_KM_H + " km/h";
        oCanhBao.textContent = "";

        const ghiChu = document.createElement("p");
        ghiChu.className = "ghi-chu";
        ghiChu.textContent = "Thêm điểm đến để bắt đầu chuyến đi.";
        oThuTu.replaceChildren(ghiChu);
    }

    function taoODiem(nhan, ma, loaiLop) {
        const o = document.createElement("div");
        o.className = "diem-thu-tu" + (loaiLop ? " " + loaiLop : "");

        const nhanEl = document.createElement("span");
        nhanEl.className = "nhan";
        nhanEl.textContent = nhan;

        const maEl = document.createElement("span");
        maEl.className = "ma";
        maEl.textContent = ma;

        o.append(nhanEl, maEl);
        return o;
    }

    function taoMuiTen() {
        const muiTen = document.createElement("span");
        muiTen.className = "muiten";
        muiTen.textContent = "→";
        return muiTen;
    }

    // vẽ tuyến

    function laySvgBanDo() {
        return document.querySelector("#mapZoom svg");
    }


    function taoDuongDi(cacDiem) {
        if (cacDiem.length < 2) {
            return "";
        }

        let duong = "M " + cacDiem[0].x + " " + cacDiem[0].y;

        for (let i = 1; i < cacDiem.length; i++) {
            duong += " L " + cacDiem[i].x + " " + cacDiem[i].y;
        }

        return duong;
    }

    function xayDungBanDoDuong() {
        const svg = laySvgBanDo();

        if (!svg) {
            return null;
        }

        const duLieu = window.BanDo.layDuLieu();
        const cacPath = Array.from(svg.querySelectorAll("#layerCasing > path"));

        const bang = new Map();
        const BUOC_LAY_MAU = 4;   // đơn vị SVG giữa hai điểm lấy mẫu
        const BAN_KINH_NOI = 14;  // nút giao phải nằm trong bán kính này

        cacPath.forEach(function (path) {
            const doDai = path.getTotalLength();

            if (!doDai) {
                return;
            }

            const soDiem = Math.max(2, Math.ceil(doDai / BUOC_LAY_MAU));
            const cacDiem = [];

            for (let i = 0; i <= soDiem; i++) {
                const diem = path.getPointAtLength((doDai * i) / soDiem);
                cacDiem.push({ x: diem.x, y: diem.y });
            }

            const cacNut = [];

            duLieu.nodes.forEach(function (nut) {
                let nhoNhat = Infinity;
                let chiSo = -1;

                for (let i = 0; i < cacDiem.length; i++) {
                    const khoangCach = Math.hypot(cacDiem[i].x - nut.x, cacDiem[i].y - nut.y);

                    if (khoangCach < nhoNhat) {
                        nhoNhat = khoangCach;
                        chiSo = i;
                    }
                }

                if (nhoNhat <= BAN_KINH_NOI) {
                    cacNut.push({ nut: nut, chiSo: chiSo });
                }
            });

            cacNut.sort(function (a, b) {
                return a.chiSo - b.chiSo;
            });

            for (let i = 0; i < cacNut.length - 1; i++) {
                const a = cacNut[i];
                const b = cacNut[i + 1];

                if (a.nut.id === b.nut.id || a.chiSo === b.chiSo) {
                    continue;
                }

                const batDau = Math.min(a.chiSo, b.chiSo);
                const ketThuc = Math.max(a.chiSo, b.chiSo);
                const doan = cacDiem.slice(batDau, ketThuc + 1);

                if (doan.length < 2) {
                    continue;
                }

                doan[0] = { x: a.nut.x, y: a.nut.y };
                doan[doan.length - 1] = { x: b.nut.x, y: b.nut.y };

                const key1 = a.nut.id + "|" + b.nut.id;
                const key2 = b.nut.id + "|" + a.nut.id;
                const cu = bang.get(key1);

                if (!cu || cu.length > doan.length) {
                    bang.set(key1, doan);
                    bang.set(key2, doan.slice().reverse());
                }
            }
        });

        return bang;
    }


    function xayDungCanhMoRong(duLieuMoRongMoi) {
        const bang = new Map();

        duLieuMoRongMoi.edges.forEach(function (canh) {
            if (!Array.isArray(canh.hinh) || canh.hinh.length < 2) {
                return;
            }

            bang.set(canh.a + "|" + canh.b, canh);
            bang.set(canh.b + "|" + canh.a, canh);
        });

        return bang;
    }

    function themDiem(danhSach, diem) {
        const cuoi = danhSach[danhSach.length - 1];

        if (!cuoi || Math.hypot(cuoi.x - diem.x, cuoi.y - diem.y) > 0.5) {
            danhSach.push({ x: diem.x, y: diem.y });
        }
    }

    function layHinhMoRong(idA, idB, nutA) {
        if (!canhMoRong) {
            return null;
        }

        const canh = canhMoRong.get(idA + "|" + idB);

        if (!canh) {
            return null;
        }

        const hinh = canh.hinh.map(function (p) {
            return { x: p.x, y: p.y };
        });

        const dauGan = Math.hypot(hinh[0].x - nutA.x, hinh[0].y - nutA.y);
        const cuoiGan = Math.hypot(hinh[hinh.length - 1].x - nutA.x, hinh[hinh.length - 1].y - nutA.y);

        if (dauGan > cuoiGan) {
            hinh.reverse();
        }

        return hinh;
    }


    function layDiemChiTiet(danhSachId) {
        const nguonNut = duLieuMoRong ? duLieuMoRong.nodes : window.BanDo.layDuLieu().nodes;
        const nutTheoId = new Map();

        nguonNut.forEach(function (nut) {
            nutTheoId.set(nut.id, nut);
        });

        if (!banDoDuong) {
            banDoDuong = xayDungBanDoDuong();
        }

        const ketQua = [];

        for (let i = 0; i < danhSachId.length - 1; i++) {
            const idA = danhSachId[i];
            const idB = danhSachId[i + 1];
            const nutA = nutTheoId.get(idA);
            const nutB = nutTheoId.get(idB);

            if (!nutA || !nutB) {
                continue;
            }

            const hinhMoRong = layHinhMoRong(idA, idB, nutA);

            if (hinhMoRong) {
                hinhMoRong.forEach(function (diem) {
                    themDiem(ketQua, diem);
                });
                continue;
            }

            const doan = banDoDuong ? banDoDuong.get(idA + "|" + idB) : null;

            if (doan) {
                doan.forEach(function (diem) {
                    themDiem(ketQua, diem);
                });
            } else {
                themDiem(ketQua, nutA);
                themDiem(ketQua, nutB);
            }
        }

        return ketQua;
    }


    function datLopTuyenDuoiNut(svg, lop) {
        const nutDau = svg.querySelector("g[data-gid]");

        if (!nutDau) {
            svg.appendChild(lop);
            return;
        }

        let moc = nutDau;

        while (moc.parentNode && moc.parentNode !== svg) {
            moc = moc.parentNode;
        }

        if (moc.parentNode === svg) {
            svg.insertBefore(lop, moc);
        } else {
            svg.appendChild(lop);
        }
    }


    const DO_DAY_NET = {
        "tuyen-quang": 20,
        "tuyen-vien": 15,
        "tuyen-chinh": 10.5,
        "tuyen-ve-quang": 16,
        "tuyen-ve-vien": 13,
        "tuyen-ve-chinh": 8,
        "tuyen-sang": 26
    };


    function taoPathTuyen(lop, duong, tenLop) {
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", duong);
        path.setAttribute("class", tenLop);
        path.setAttribute("stroke-width", DO_DAY_NET[tenLop]);
        path.setAttribute("pathLength", "1");
        lop.appendChild(path);
        return path;
    }


    function chayHieuUngVe(cacPath, tuyChon, khiXong) {
        const dauVao = [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }];
        const duongCong = "cubic-bezier(0.22, 0.61, 0.36, 1)";
        let animCuoi = null;

        cacPath.forEach(function (path) {
            path.style.strokeDasharray = "1";
            animCuoi = path.animate(dauVao, {
                duration: tuyChon.duration,
                delay: tuyChon.delay || 0,
                easing: duongCong,
                fill: "backwards"
            });
        });

        if (khiXong) {
            if (animCuoi) {
                animCuoi.onfinish = khiXong;
            } else {
                khiXong();
            }
        }
    }

    function veTuyenCoHieuUng(danhSachDi, danhSachVe) {
        const svg = laySvgBanDo();

        if (!svg) {
            return;
        }

        const cacDiemDi = Array.isArray(danhSachDi) && danhSachDi.length >= 2
            ? layDiemChiTiet(danhSachDi)
            : [];
        const cacDiemVe = Array.isArray(danhSachVe) && danhSachVe.length >= 2
            ? layDiemChiTiet(danhSachVe)
            : [];

        let lop = svg.querySelector("#lopDuongDi");

        if (!lop) {
            lop = document.createElementNS(SVG_NS, "g");
            lop.setAttribute("id", "lopDuongDi");
            lop.setAttribute("pointer-events", "none");
            svg.appendChild(lop);
        }

        lop.replaceChildren();
        datLopTuyenDuoiNut(svg, lop);

        const duongDi = taoDuongDi(cacDiemDi);
        const duongVe = taoDuongDi(cacDiemVe);

        if (!duongDi && !duongVe) {
            return;
        }

        const tatCaDiem = cacDiemDi.slice();
        cacDiemVe.forEach(function (diem) {
            themDiem(tatCaDiem, diem);
        });
        diemTuyenHienTai = tatCaDiem;

        //quầng xanh nhạt khi rê chuột:
        const sang = document.createElementNS(SVG_NS, "path");
        sang.setAttribute("d", [duongDi, duongVe].filter(Boolean).join(" "));
        sang.setAttribute("class", "tuyen-sang");
        sang.setAttribute("stroke-width", DO_DAY_NET["tuyen-sang"]);
        sang.setAttribute("pathLength", "1");
        lop.appendChild(sang);


        let quangVe = null;
        let vienVe = null;
        let chinhVe = null;

        if (duongVe) {
            quangVe = taoPathTuyen(lop, duongVe, "tuyen-ve-quang");
            vienVe = taoPathTuyen(lop, duongVe, "tuyen-ve-vien");
        }

        const cacPathDi = [];
        if (duongDi) {
            const quang = taoPathTuyen(lop, duongDi, "tuyen-quang");
            const vien = taoPathTuyen(lop, duongDi, "tuyen-vien");
            const chinh = taoPathTuyen(lop, duongDi, "tuyen-chinh");
            cacPathDi.push(quang, vien, chinh);
        }

        if (duongVe) {
            chinhVe = taoPathTuyen(lop, duongVe, "tuyen-ve-chinh");
        }

        if (cacPathDi.length > 0) {
            chayHieuUngVe(cacPathDi.slice(0, 2), { duration: 900 });
            chayHieuUngVe([cacPathDi[2]], { duration: 850, delay: 80 });
        }

        if (chinhVe) {
            const treVe = duongDi ? 650 : 0;
            chayHieuUngVe([quangVe, vienVe], { duration: 750, delay: treVe });
            chayHieuUngVe([chinhVe], { duration: 700, delay: treVe + 60 }, function () {
                chinhVe.removeAttribute("pathLength");
                chinhVe.style.strokeDasharray = "12 14";
            });
        }
    }

    //hiển thị

    function hienTuyen(ketQua) {
        if (!ketQua.ok) {
            hienLoi(ketQua.loi);
            return;
        }


        duLieuMoRong = ketQua.duLieu;
        canhMoRong = xayDungCanhMoRong(duLieuMoRong);
        tenTheoMa = layBangTen();

        const tongKm = ketQua.tongKm;
        const phut = (tongKm / VAN_TOC_KM_H) * 60;

        oQuangDuong.textContent = dinhDangKm(tongKm);
        oThoiGian.textContent = dinhDangThoiGian(phut);
        oVanToc.textContent = VAN_TOC_KM_H + " km/h";

        const maKho = window.BanDo.layDuLieu().nodes.find(function (nut) {
            return nut.type === "kho";
        }).id;

        oThuTu.replaceChildren();
        oThuTu.appendChild(taoODiem("Kho", maKho, "la-kho"));

        let soGiao = 0;

        ketQua.khuc.forEach(function (chang) {
            oThuTu.appendChild(taoMuiTen());

            if (chang.den === maKho) {
                oThuTu.appendChild(taoODiem("Về", maKho, "la-ve"));
            } else {
                soGiao++;
                oThuTu.appendChild(taoODiem("Giao " + soGiao, tenDiem(chang.den)));
            }
        });

        oCanhBao.textContent = ketQua.khongToiDuoc.length > 0
            ? "Không tới được: " + ketQua.khongToiDuoc.map(tenDiem).join(", ") +
            " (do đường bị chặn hoặc đồ thị bị cắt rời)."
            : "";

        const tatCaDi = [];
        const tatCaVe = [];

        ketQua.khuc.forEach(function (chang) {
            const dich = chang.den === maKho ? tatCaVe : tatCaDi;
            chang.duong.forEach(function (id, i) {
                if (i === 0 && dich[dich.length - 1] === id) {
                    return;
                }
                dich.push(id);
            });
        });

        veTuyenCoHieuUng(tatCaDi, tatCaVe);
    }

    function hienLoi(thongBao) {
        xoaNoiDung();
        oCanhBao.textContent = thongBao;
        window.BanDo.xoaDuongDi();
    }

    function xoa() {
        xoaNoiDung();
        diemTuyenHienTai = null;
        duLieuMoRong = null;
        canhMoRong = null;
        tenTheoMa = new Map();

        window.BanDo.xoaDuongDi();
    }

    window.KetQua = {
        hienTuyen: hienTuyen,
        hienLoi: hienLoi,
        xoa: xoa,
        diemTheoDuong: layDiemChiTiet,
        layDiemTuyen: function () {
            return diemTuyenHienTai;
        }
    };

})();
