"use strict";

(function () {

    const o1 = document.getElementById("banDo");
    const BanDo = window.BanDo;

    const CHE_DO = {
        KHONG: "khong",
        TAO_DIEM: "taoDiem",
        HUY_DIEM: "huyDiem",
        CAO_DIEM: "caoDiem",
        NGAP: "ngap"
    };

    const CHE_DO_MAC_DINH = CHE_DO.TAO_DIEM;
    const SVG_NS = "http://www.w3.org/2000/svg";
    const BAN_KINH_CHON_DIEM = 24;
    const BAN_KINH_CHON_CANH = 18;
    const HANH_VI_CHUOT = 6;
    const KHOANG_RE_TUYEN_PX = 14;

    let cheDo = CHE_DO_MAC_DINH;

    const loaiSuCo = new Map();

    let lanBam = null;
    let dangHuyKeo = false;

    const nutTaoDiem = document.getElementById("nutTaoDiem");
    const nutHuyDiem = document.getElementById("nutHuyDiem");
    const nutCaoDiem = document.getElementById("nutCaoDiem");
    const nutNgap = document.getElementById("nutNgap");
    const nutTimDuong = document.getElementById("nutTimDuong");
    const nutDatLai = document.getElementById("nutDatLai");
    const chkQuayVe = document.getElementById("chkQuayVe");
    const oThongBao = document.getElementById("thongBao");
    const oSoLieu = document.getElementById("soLieuThietLap");
    const oDanhSachDiemChon = document.getElementById("danhSachDiemChon");
    const oChonDiaDiem = document.getElementById("chonDiaDiem");

    //tiện ích


    function laySvg() {
        return document.querySelector("#mapZoom svg");
    }

    function layDuLieu() {
        return BanDo.layDuLieu();
    }

    function layKho() {
        return layDuLieu().nodes.find(function (nut) {
            return nut.type === "kho";
        });
    }

    function layZoom() {
        return Math.max(1, BanDo.layMucZoom());
    }

    function doiSangToaDoSVG(clientX, clientY) {
        const svg = laySvg();
        const diem = svg.createSVGPoint();
        diem.x = clientX;
        diem.y = clientY;
        return diem.matrixTransform(svg.getScreenCTM().inverse());
    }

    function thongBao(chu, loai) {
        oThongBao.textContent = chu;
        oThongBao.classList.remove("loi", "ok");

        if (loai) {
            oThongBao.classList.add(loai);
        }
    }

   
    function tenDiemDen(diem) {
        return diem.ten || "Điểm " + diem.id.replace("giao-", "");
    }


    function khoangCachToiDoanThang(p, a, b) {
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const apx = p.x - a.x;
        const apy = p.y - a.y;
        const binhPhuongDoDai = abx * abx + aby * aby;

        if (binhPhuongDoDai === 0) {
            return Math.hypot(apx, apy);
        }

        /* t là vị trí hình chiếu trên đoạn, kẹp trong [0, 1]. */
        let t = (apx * abx + apy * aby) / binhPhuongDoDai;
        t = Math.max(0, Math.min(1, t));

        const x = a.x + t * abx;
        const y = a.y + t * aby;

        return Math.hypot(p.x - x, p.y - y);
    }

    function timDiemDenGanNhat(toaDo) {
        const banKinh = Math.max(14, BAN_KINH_CHON_DIEM / layZoom());
        let ganNhat = null;
        let nhoNhat = banKinh;

        BanDo.layDanhSachDiemGiaoHang().forEach(function (diem) {
            const khoangCach = Math.hypot(diem.x - toaDo.x, diem.y - toaDo.y);

            if (khoangCach < nhoNhat) {
                nhoNhat = khoangCach;
                ganNhat = diem;
            }
        });

        return ganNhat;
    }

    const duongCongCache = new Map();


    function layDuongCong(canh) {
        if (duongCongCache.has(canh.id)) {
            return duongCongCache.get(canh.id);
        }

        const duLieu = layDuLieu();
        const a = duLieu.nodes.find(function (nut) { return nut.id === canh.a; });
        const b = duLieu.nodes.find(function (nut) { return nut.id === canh.b; });
        let diem = window.KetQua.diemTheoDuong([canh.a, canh.b]);

        if (diem.length < 2) {
            diem = [a, b];
        }

        if (laySvg()) {
            duongCongCache.set(canh.id, diem);
        }

        return diem;
    }

    function khoangCachToiDuongCong(p, diem) {
        let nhoNhat = Infinity;

        for (let i = 0; i + 1 < diem.length; i++) {
            nhoNhat = Math.min(nhoNhat, khoangCachToiDoanThang(p, diem[i], diem[i + 1]));
        }

        return nhoNhat;
    }

    function timCanhGanNhat(toaDo) {
        const duLieu = layDuLieu();
        const banKinh = BAN_KINH_CHON_CANH / layZoom();
        let ganNhat = null;
        let nhoNhat = banKinh;

        duLieu.edges.forEach(function (canh) {
            const khoangCach = khoangCachToiDuongCong(toaDo, layDuongCong(canh));

            if (khoangCach < nhoNhat) {
                nhoNhat = khoangCach;
                ganNhat = canh;
            }
        });

        return ganNhat;
    }


    const LOP_RE_ID = "lopRe";
    let canhDangRe = null;

    function laCheDoDanhDauCanh() {
        return cheDo === CHE_DO.CAO_DIEM || cheDo === CHE_DO.NGAP;
    }

    function xoaDuongRe() {
        canhDangRe = null;
        const svg = laySvg();
        const lop = svg && svg.querySelector("#" + LOP_RE_ID);

        if (lop) {
            lop.replaceChildren();
        }
    }

    function veDuongRe(canh) {
        const svg = laySvg();

        let lop = svg.querySelector("#" + LOP_RE_ID);

        if (!lop) {
            lop = document.createElementNS(SVG_NS, "g");
            lop.setAttribute("id", LOP_RE_ID);
            lop.setAttribute("pointer-events", "none");
            svg.appendChild(lop);
        }

        lop.replaceChildren();

        const duong = document.createElementNS(SVG_NS, "polyline");
        duong.setAttribute("points", layDuongCong(canh).map(function (p) {
            return p.x + "," + p.y;
        }).join(" "));
        duong.setAttribute("class", "duong-re");
        lop.appendChild(duong);

        canhDangRe = canh;
    }

    function capNhatDuongRe(e) {
        if (!laCheDoDanhDauCanh() || !laySvg() ||
            !o1.contains(e.target) || e.target.closest(".dieukhien")) {
            if (canhDangRe) {
                xoaDuongRe();
            }
            return;
        }

        const canh = timCanhGanNhat(doiSangToaDoSVG(e.clientX, e.clientY));

        if (!canh) {
            if (canhDangRe) {
                xoaDuongRe();
            }
            return;
        }

        if (canhDangRe && canhDangRe.id === canh.id) {
            return;
        }

        veDuongRe(canh);
    }

    function capNhatQuangTuyen(e) {
        const svg = laySvg();
        const quang = svg && svg.querySelector("#lopDuongDi .tuyen-sang");

        if (!quang) {
            return;
        }

        const diemTuyen = window.KetQua.layDiemTuyen();
        const dangTrenBanDo = e.target.closest("#banDo");

        if (!dangTrenBanDo || !diemTuyen || diemTuyen.length < 2) {
            quang.classList.remove("hien");
            return;
        }

        const tiLe = Math.abs(svg.getScreenCTM().a) || 1;
        const toaDo = doiSangToaDoSVG(e.clientX, e.clientY);
        const nguong = KHOANG_RE_TUYEN_PX / tiLe;

        let gan = false;

        for (let i = 0; i + 1 < diemTuyen.length && !gan; i++) {
            if (khoangCachToiDoanThang(toaDo, diemTuyen[i], diemTuyen[i + 1]) <= nguong) {
                gan = true;
            }
        }

        quang.classList.toggle("hien", gan);
    }

    // đổi chế độ với cập nhập giao diện
  

    function datCheDoMoi(cheDoMoi) {
        cheDo = (cheDo === cheDoMoi) ? CHE_DO.KHONG : cheDoMoi;

        BanDo.datCheDo("chonDiem");

        capNhatGiaoDien();
        thongBaoTheoCheDo();
    }

    function thongBaoTheoCheDo() {
        if (cheDo === CHE_DO.TAO_DIEM) {
            thongBao("Bấm đúp trên bản đồ để thêm điểm đến.");
        } else if (cheDo === CHE_DO.HUY_DIEM) {
            thongBao("Chọn ghim cần bỏ trên bản đồ.");
        } else if (cheDo === CHE_DO.CAO_DIEM) {
            thongBao("Chọn đoạn cao điểm cần tránh. Bấm lại để bỏ.");
        } else if (cheDo === CHE_DO.NGAP) {
            thongBao("Chọn đoạn ngập cần tránh. Bấm lại để bỏ.");
        } else {
            thongBao("Chọn một thao tác để tiếp tục.");
        }
    }

    function capNhatGiaoDien() {
        o1.dataset.cheDo = cheDo;

        const cacNut = [
            [nutTaoDiem, CHE_DO.TAO_DIEM],
            [nutHuyDiem, CHE_DO.HUY_DIEM],
            [nutCaoDiem, CHE_DO.CAO_DIEM],
            [nutNgap, CHE_DO.NGAP]
        ];

        cacNut.forEach(function (cap) {
            const nut = cap[0];
            const ma = cap[1];

            const dangBat = cheDo === ma;
            nut.classList.toggle("dang-bat", dangBat);
            nut.setAttribute("aria-pressed", dangBat ? "true" : "false");
        });

        if (!laCheDoDanhDauCanh()) {
            xoaDuongRe();
        }

        capNhatSoLieu();
    }

    function capNhatSoLieu() {
        const daChon = BanDo.layDanhSachDiemGiaoHang();
        let soCaoDiem = 0;
        let soNgap = 0;

        loaiSuCo.forEach(function (loai) {
            if (loai === CHE_DO.CAO_DIEM) {
                soCaoDiem++;
            } else {
                soNgap++;
            }
        });

        if (oSoLieu) {
            let thongTin = daChon.length + " điểm đến";

            if (soCaoDiem > 0) {
                thongTin += " · " + soCaoDiem + " đoạn cao điểm";
            }

            if (soNgap > 0) {
                thongTin += " · " + soNgap + " đoạn ngập";
            }

            // Khi chưa có điểm hay sự cố, không lặp lại thông tin của trạng thái trống.
            if (daChon.length === 0 && soCaoDiem === 0 && soNgap === 0) {
                thongTin = "";
            }

            oSoLieu.textContent = thongTin;
        }

        capNhatDanhSachChip(daChon);
        capNhatDanhSachDiaDiem(daChon);
    }

    function capNhatDanhSachChip(daChon) {
        oDanhSachDiemChon.replaceChildren();

        daChon.forEach(function (diem) {
            const ten = tenDiemDen(diem);
            const chip = document.createElement("span");
            chip.className = "chip-diem";

            const nhan = document.createElement("span");
            nhan.textContent = ten;

            const nutBo = document.createElement("button");
            nutBo.type = "button";
            nutBo.className = "nut-bo-chip";
            nutBo.setAttribute("aria-label", "Bỏ chọn điểm " + ten);
            nutBo.title = "Bỏ chọn điểm " + ten;
            nutBo.textContent = "×";
            nutBo.addEventListener("click", function () {
                /* anDiem gọi khiThayDoi, nên giao diện và kết quả được cập nhật tự động. */
                BanDo.anDiem(diem.id);
                thongBao("Đã bỏ chọn điểm " + ten + ".", "ok");
            });

            chip.addEventListener("mouseenter", function () {
                if (typeof BanDo.noiBatDiem === "function") {
                    BanDo.noiBatDiem(diem.id, true);
                }
            });
            chip.addEventListener("mouseleave", function () {
                if (typeof BanDo.noiBatDiem === "function") {
                    BanDo.noiBatDiem(diem.id, false);
                }
            });

            chip.append(nhan, nutBo);
            oDanhSachDiemChon.appendChild(chip);
        });
    }

    function capNhatDanhSachDiaDiem(daChon) {
        const daCoDiaDiem = new Set(daChon.map(function (diem) {
            return diem.diaDiemId;
        }).filter(Boolean));

        oChonDiaDiem.replaceChildren();

        const macDinh = document.createElement("option");
        macDinh.value = "";
        macDinh.textContent = "Chọn địa điểm…";
        oChonDiaDiem.appendChild(macDinh);

        BanDo.layDiaDiemMacDinh().forEach(function (diaDiem) {
            const daCo = daCoDiaDiem.has(diaDiem.id);
            const o = document.createElement("option");

            o.value = diaDiem.id;
            o.textContent = diaDiem.ten + (daCo ? " (đã chọn)" : "");
            o.disabled = daCo;
            oChonDiaDiem.appendChild(o);
        });

        oChonDiaDiem.value = "";
    }

    // XỬ LÝ CÚ BẤM TRÊN BẢN ĐỒ VÀ DANH SÁCH ĐỊA ĐIỂM


    function chonDiaDiemCoSan() {
        const id = oChonDiaDiem.value;

        if (!id) {
            return;
        }

        const diaDiem = BanDo.layDiaDiemMacDinh().find(function (item) {
            return item.id === id;
        });
        const ten = diaDiem.ten;

        const ketQua = BanDo.themDiaDiemMacDinh(id);
        oChonDiaDiem.value = "";

        if (!ketQua) {
            thongBao("Không đặt được " + ten + ": vị trí nằm trên đường hoặc ngoài bản đồ.", "loi");
            return;
        }

        thongBao("Đã thêm điểm đến: " + ten + ".", "ok");
    }

    function xuLyBamDup(e) {
        if (!o1.contains(e.target) || e.target.closest(".dieukhien")) {
            return;
        }

        if (cheDo !== CHE_DO.TAO_DIEM) {
            // chặn map.js tạo điểm khi đang ở chế độ khác
            e.stopPropagation();
            return;
        }

        const truoc = BanDo.layDanhSachDiemGiaoHang().length;

        // map.js xử lý đúp chuột đồng bộ, nên kiểm tra kết quả sau khi nó chạy xong
        setTimeout(function () {
            const danhSach = BanDo.layDanhSachDiemGiaoHang();

            if (danhSach.length === truoc) {
                thongBao("Không đặt được điểm ở vị trí này: nằm trên đường hoặc ngoài bản đồ.", "loi");
            } else {
                thongBao("Đã thêm điểm đến " + danhSach[danhSach.length - 1].id + ".", "ok");
            }
        }, 0);
    }

    function batDauTheoDoi(e) {
        if (!o1.contains(e.target) || e.target.closest(".dieukhien")) {
            lanBam = null;
            return;
        }

        if (e.pointerType === "mouse" && e.button !== 0) {
            lanBam = null;
            return;
        }

        lanBam = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY
        };
    }

    function ketThucTheoDoi(e) {
        if (dangHuyKeo || !lanBam || e.pointerId !== lanBam.id) {
            return;
        }

        const daDiChuyen = Math.abs(e.clientX - lanBam.x) + Math.abs(e.clientY - lanBam.y);
        const laCuBam = daDiChuyen < HANH_VI_CHUOT;
        const ketThucTrongBanDo = o1.contains(e.target) && !e.target.closest(".dieukhien");

        lanBam = null;

        if (!ketThucTrongBanDo || !laCuBam) {
            return;
        }

        // Chế độ tạo điểm không cần chặn: để map.js xử lý như bình thường
        if (cheDo === CHE_DO.TAO_DIEM) {
            return;
        }

        // cac chế dộ khác
        e.stopPropagation();

        dangHuyKeo = true;
        window.dispatchEvent(new PointerEvent("pointercancel", {
            pointerId: e.pointerId,
            bubbles: true
        }));
        dangHuyKeo = false;

        const svg = laySvg();

        if (!svg) {
            return;
        }

        const toaDo = doiSangToaDoSVG(e.clientX, e.clientY);

        if (cheDo === CHE_DO.HUY_DIEM) {
            xuLyHuyDiem(toaDo);
        } else if (cheDo === CHE_DO.CAO_DIEM || cheDo === CHE_DO.NGAP) {
            xuLyDanhDauCanh(toaDo, cheDo);
        } else {
            thongBao("Chưa bật chế độ nào. Bật một nút ở vùng thiết lập trước.");
        }
    }

    function xuLyHuyDiem(toaDo) {
        const diem = timDiemDenGanNhat(toaDo);

        if (!diem) {
            thongBao("Không có điểm đến nào gần đây. Bấm sát vào điểm cần hủy.");
            return;
        }

        BanDo.anDiem(diem.id);
        thongBao("Đã hủy điểm " + tenDiemDen(diem) + ".", "ok");
    }

    // Đồng bộ trạng thái sự cố sang map.js
    function dongBoTrangThaiMap(idCanh) {
        const loai = loaiSuCo.get(idCanh);

        if (!loai) {
            BanDo.xoaTrangThaiCanh(idCanh);
            return;
        }

        BanDo.datTrangThaiCanh(idCanh, loai === CHE_DO.NGAP ? "ngap" : "chan");
    }

    function xuLyDanhDauCanh(toaDo, loai) {
        const canh = timCanhGanNhat(toaDo);

        if (!canh) {
            thongBao("Không có đoạn đường nào gần đây. Bấm sát vào đoạn đường cần đánh dấu.");
            return;
        }

        const loaiCu = loaiSuCo.get(canh.id);
        const tenLoai = loai === CHE_DO.NGAP ? "ngập lụt" : "giờ cao điểm";

        if (loaiCu === loai) {
            loaiSuCo.delete(canh.id);
            thongBao("Đã bỏ đánh dấu " + tenLoai + " cho đoạn " + canh.id + ".", "ok");
        } else {
            loaiSuCo.set(canh.id, loai);
            thongBao("Đã đánh dấu " + tenLoai + " cho đoạn " + canh.id + ".", "ok");
        }

        dongBoTrangThaiMap(canh.id);
        veLaiSuCo();
        capNhatSauThayDoi();
    }

    // vẽ đấu sự cố lên bản đồ

    function veLaiSuCo() {
        const svg = laySvg();

        if (!svg) {
            return;
        }

        let nhom = svg.querySelector("#lopSuCo");

        if (!nhom) {
            nhom = document.createElementNS(SVG_NS, "g");
            nhom.setAttribute("id", "lopSuCo");
            nhom.setAttribute("pointer-events", "none");
            svg.appendChild(nhom);
        }

        nhom.replaceChildren();

        const canhTheoId = new Map();

        layDuLieu().edges.forEach(function (canh) {
            canhTheoId.set(canh.id, canh);
        });

        loaiSuCo.forEach(function (loai, idCanh) {
            const canh = canhTheoId.get(idCanh);

            /* Vẽ theo đường phố thật, không nối thẳng hai nút. */
            const duong = document.createElementNS(SVG_NS, "polyline");
            duong.setAttribute("points", layDuongCong(canh).map(function (p) {
                return p.x + "," + p.y;
            }).join(" "));
            duong.setAttribute("class", "canh-su-co " +
                (loai === CHE_DO.NGAP ? "canh-ngap" : "canh-cao-diem"));

            nhom.appendChild(duong);
        });

        /* Đưa lớp sự cố lên trên tuyến đường vừa vẽ. */
        svg.appendChild(nhom);
    }

    //  TÌM LỘ TRÌNH VÀ ĐẶT LẠI


    // Được gọi khi điểm đến hoặc đoạn đánh dấu thay đổi: xóa kết quả cũ
    function capNhatSauThayDoi() {
        capNhatSoLieu();
        window.KetQua.xoa();
    }

    function timDuong() {
        const diemDen = BanDo.layDanhSachDiemGiaoHang();

        if (diemDen.length === 0) {
            thongBao("Hãy bấm đúp vào bản đồ hoặc chọn địa điểm có sẵn để tạo điểm đến.", "loi");
            window.KetQua.hienLoi("Chưa chọn điểm đến nào.");
            return;
        }

        // cả đoạn ngập và đoạn cao điểm đều bị bỏ khỏi đồ thị
        const ketQua = Thuattoan.timLoTrinh(layDuLieu(), layKho().id, diemDen, {
            canhBiChan: new Set(loaiSuCo.keys()),
            quayVe: chkQuayVe.checked,
            hinhHocCanh: layDuongCong
        });

        window.KetQua.hienTuyen(ketQua);
        veLaiSuCo();

        if (!ketQua.ok) {
            thongBao(ketQua.loi, "loi");
            return;
        }

        let chu = "Đã tính lộ trình qua " + ketQua.khuc.length + " chặng.";

        if (ketQua.khongToiDuoc.length > 0) {
            chu += " Có " + ketQua.khongToiDuoc.length + " điểm không tới được.";
        }

        if (ketQua.loiQuayVe) {
            chu += " " + ketQua.loiQuayVe;
        }

        thongBao(chu, "ok");
    }

    function datLai() {
        // Bỏ toàn bộ điểm đến
        BanDo.layDanhSachDiemChon().forEach(function (id) {
            BanDo.anDiem(id);
        });

        // Xóa toàn bộ đánh dấu đoạn đường.
        loaiSuCo.forEach(function (loai, idCanh) {
            BanDo.xoaTrangThaiCanh(idCanh);
        });
        loaiSuCo.clear();

        BanDo.xoaDuongDi();
        window.KetQua.xoa();
        chkQuayVe.checked = false;

        cheDo = CHE_DO_MAC_DINH;
        BanDo.datCheDo("chonDiem");
        BanDo.dungVaoKho();

        veLaiSuCo();
        capNhatGiaoDien();
        thongBaoTheoCheDo();
    }

    // GẮN SỰ KIỆN VÀ KHỞI ĐỘNG

    function ganSuKien() {
        nutTaoDiem.addEventListener("click", function () {
            datCheDoMoi(CHE_DO.TAO_DIEM);
        });
        nutHuyDiem.addEventListener("click", function () {
            datCheDoMoi(CHE_DO.HUY_DIEM);
        });
        nutCaoDiem.addEventListener("click", function () {
            datCheDoMoi(CHE_DO.CAO_DIEM);
        });
        nutNgap.addEventListener("click", function () {
            datCheDoMoi(CHE_DO.NGAP);
        });
        nutTimDuong.addEventListener("click", timDuong);
        nutDatLai.addEventListener("click", datLai);
        oChonDiaDiem.addEventListener("change", chonDiaDiemCoSan);


        window.addEventListener("dblclick", xuLyBamDup, true);
        window.addEventListener("pointerdown", batDauTheoDoi, true);
        window.addEventListener("pointerup", ketThucTheoDoi, true);
        window.addEventListener("pointermove", capNhatDuongRe);
        window.addEventListener("pointermove", capNhatQuangTuyen);
    }

    BanDo.khiThayDoi = capNhatSauThayDoi;

    ganSuKien();
    capNhatGiaoDien();
    thongBaoTheoCheDo();

})();
