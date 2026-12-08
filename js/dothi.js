class Graph {
    constructor(sodinh) {
        this.sodinh = sodinh;
        this.matranke = [];
        for (let u = 0; u < sodinh; u++) {
            this.matranke.push(new Array(sodinh).fill(0));
        }
    }

    addCanh(u, v, trongso) {
        this.matranke[u][v] = trongso;
        this.matranke[v][u] = trongso;
    }
}

window.Graph = Graph;

(function () {
    const NGUONG_TRUNG_NUT = 1.5;
    const NGUONG_SAT_DUONG = 1.5;
    const KM_MOI_DON_VI_MAC_DINH = 0.002;

    function khoangCach(p, q) {
        return Math.hypot(p.x - q.x, p.y - q.y);
    }

    function saoChepDiem(p) {
        return { x: p.x, y: p.y };
    }

    function layBangNut(duLieu) {
        const bang = new Map();
        duLieu.nodes.forEach(function (nut) {
            bang.set(nut.id, nut);
        });
        return bang;
    }

    function doDaiCongDon(hinh) {
        const cum = [0];
        for (let i = 1; i < hinh.length; i++) {
            cum.push(cum[i - 1] + khoangCach(hinh[i - 1], hinh[i]));
        }
        return cum;
    }

    function diemTaiDoDai(hinh, cum, s) {
        const cuoi = hinh.length - 1;

        if (s <= 0) {
            return saoChepDiem(hinh[0]);
        }

        if (s >= cum[cuoi]) {
            return saoChepDiem(hinh[cuoi]);
        }

        for (let i = 0; i < cuoi; i++) {
            if (s <= cum[i + 1]) {
                const doan = cum[i + 1] - cum[i];
                const tiLe = doan > 0 ? (s - cum[i]) / doan : 0;
                return {
                    x: hinh[i].x + tiLe * (hinh[i + 1].x - hinh[i].x),
                    y: hinh[i].y + tiLe * (hinh[i + 1].y - hinh[i].y)
                };
            }
        }

        return saoChepDiem(hinh[cuoi]);
    }

    function catHinh(hinh, cum, s0, s1) {
        const kq = [diemTaiDoDai(hinh, cum, s0)];

        for (let i = 1; i < hinh.length - 1; i++) {
            if (cum[i] > s0 + 1e-9 && cum[i] < s1 - 1e-9) {
                kq.push(saoChepDiem(hinh[i]));
            }
        }

        kq.push(diemTaiDoDai(hinh, cum, s1));
        return kq;
    }

    function layHinhCanh(canh, nutTheoId, tuyChon) {
        const a = nutTheoId.get(canh.a);
        const b = nutTheoId.get(canh.b);

        if (!a || !b) {
            return null;
        }

        let hinh = null;

        if (typeof tuyChon.hinhHocCanh === "function") {
            try {
                hinh = tuyChon.hinhHocCanh(canh);
            } catch (loi) {
                hinh = null;
            }
        }

        if (!Array.isArray(hinh) || hinh.length < 2) {
            return [saoChepDiem(a), saoChepDiem(b)];
        }

        hinh = hinh.map(saoChepDiem);

        if (khoangCach(hinh[0], a) > khoangCach(hinh[hinh.length - 1], a)) {
            hinh.reverse();
        }

        return hinh;
    }

    function layBangHinh(duLieu, nutTheoId, tuyChon) {
        const bang = new Map();

        duLieu.edges.forEach(function (canh) {
            const hinh = layHinhCanh(canh, nutTheoId, tuyChon);

            if (hinh) {
                bang.set(canh.id, { hinh: hinh, cum: doDaiCongDon(hinh) });
            }
        });

        return bang;
    }

    function uocLuongKmMoiDonVi(duLieu, bangHinh, tuyChon) {
        if (tuyChon && tuyChon.kmMoiDonVi > 0) {
            return tuyChon.kmMoiDonVi;
        }

        const tiLe = [];

        duLieu.edges.forEach(function (canh) {
            const h = bangHinh.get(canh.id);

            if (!h) {
                return;
            }

            const dai = h.cum[h.cum.length - 1];

            if (dai >= 100 && canh.km >= 0.3) {
                tiLe.push(canh.km / dai);
            }
        });

        if (tiLe.length === 0) {
            return KM_MOI_DON_VI_MAC_DINH;
        }

        tiLe.sort(function (p, q) { return p - q; });
        return tiLe[Math.floor(tiLe.length / 2)];
    }

    function chieuLenHinh(p, hinh, cum) {
        let tot = null;

        for (let i = 0; i + 1 < hinh.length; i++) {
            const a = hinh[i];
            const b = hinh[i + 1];
            const abx = b.x - a.x;
            const aby = b.y - a.y;
            const binhPhuong = abx * abx + aby * aby;
            let t = 0;

            if (binhPhuong > 0) {
                t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / binhPhuong;
                t = Math.max(0, Math.min(1, t));
            }

            const x = a.x + t * abx;
            const y = a.y + t * aby;
            const kc = Math.hypot(p.x - x, p.y - y);

            if (!tot || kc < tot.khoangCach) {
                tot = {
                    x: x,
                    y: y,
                    khoangCach: kc,
                    s: cum[i] + t * Math.sqrt(binhPhuong)
                };
            }
        }

        return tot;
    }

    function chieuDiem(p, duLieu, bangHinh) {
        let tot = null;

        duLieu.edges.forEach(function (canh) {
            const h = bangHinh.get(canh.id);

            if (!h) {
                return;
            }

            const kq = chieuLenHinh(p, h.hinh, h.cum);

            if (kq && (!tot || kq.khoangCach < tot.khoangCach)) {
                tot = kq;
                tot.canh = canh;
                tot.tongDai = h.cum[h.cum.length - 1];
            }
        });

        if (tot) {
            tot.t = tot.tongDai > 0 ? tot.s / tot.tongDai : 0;
        }

        return tot;
    }

    function chieuDiemLenCanh(duLieu, diem, tuyChon) {
        tuyChon = tuyChon || {};

        if (!diem || !isFinite(diem.x) || !isFinite(diem.y)) {
            return { ok: false, loi: "Tọa độ điểm không hợp lệ." };
        }

        const nutTheoId = layBangNut(duLieu);
        const bangHinh = tuyChon.bangHinh || layBangHinh(duLieu, nutTheoId, tuyChon);
        const kq = chieuDiem(diem, duLieu, bangHinh);

        if (!kq) {
            return { ok: false, loi: "Dữ liệu bản đồ không có đoạn đường nào." };
        }

        const banKinh = tuyChon.banKinhToiDa === undefined ? Infinity : tuyChon.banKinhToiDa;

        if (kq.khoangCach > banKinh) {
            return { ok: false, loi: "Điểm cách đường quá xa." };
        }

        return {
            ok: true,
            x: diem.x,
            y: diem.y,
            xDuong: kq.x,
            yDuong: kq.y,
            canh: kq.canh,
            t: kq.t,
            khoangCachChieu: kq.khoangCach,
            kmTiepCan: kq.khoangCach * uocLuongKmMoiDonVi(duLieu, bangHinh, tuyChon)
        };
    }

    function moRongDuLieu(duLieu, cacDiem, tuyChon) {
        tuyChon = tuyChon || {};

        const nutTheoId = layBangNut(duLieu);
        const bangHinh = layBangHinh(duLieu, nutTheoId, tuyChon);
        const kmMoiDonVi = uocLuongKmMoiDonVi(duLieu, bangHinh, tuyChon);
        const banKinh = tuyChon.banKinhToiDa === undefined ? Infinity : tuyChon.banKinhToiDa;
        const nodes = duLieu.nodes.slice();
        const canhNoi = [];
        const theoCanh = new Map();
        const diemGiao = [];
        const daDung = new Set();

        (cacDiem || []).forEach(function (diem, i) {
            const id = diem && diem.id !== undefined ? String(diem.id) : "GH" + (i + 1);

            if (nutTheoId.has(id) || daDung.has(id)) {
                diemGiao.push({
                    id: id,
                    ok: false,
                    loi: "Mã điểm " + id + " trùng với một nút có sẵn hoặc điểm khác, hãy đặt mã khác (ví dụ giao-1, GH1...)."
                });
                return;
            }

            daDung.add(id);

            const kq = (diem && isFinite(diem.x) && isFinite(diem.y))
                ? chieuDiem(diem, duLieu, bangHinh)
                : null;

            if (!kq) {
                diemGiao.push({ id: id, ok: false, loi: "Không chiếu được điểm " + id + " lên đường." });
                return;
            }

            if (kq.khoangCach > banKinh) {
                diemGiao.push({ id: id, ok: false, loi: "Điểm " + id + " cách đường quá xa." });
                return;
            }

            const canh = kq.canh;
            const dA = kq.s;
            const dB = kq.tongDai - kq.s;

            let dinhDuong;

            if (kq.tongDai === 0 || dA <= NGUONG_TRUNG_NUT) {
                dinhDuong = canh.a;
            } else if (dB <= NGUONG_TRUNG_NUT) {
                dinhDuong = canh.b;
            } else {
                const ds = theoCanh.get(canh.id) || [];
                const trung = ds.find(function (q) {
                    return Math.abs(q.s - kq.s) <= NGUONG_TRUNG_NUT;
                });

                if (trung) {
                    dinhDuong = trung.id;
                } else {
                    const satDuong = kq.khoangCach <= NGUONG_SAT_DUONG;

                    dinhDuong = satDuong ? id : id + "~duong";
                    ds.push({ id: dinhDuong, s: kq.s });
                    theoCanh.set(canh.id, ds);
                    nodes.push({
                        id: dinhDuong,
                        x: kq.x,
                        y: kq.y,
                        type: satDuong ? "diem_giao" : "diem_chieu",
                        ao: true
                    });
                }
            }

            const kmTiepCan = kq.khoangCach * kmMoiDonVi;
            let dinh = dinhDuong;

            if (kq.khoangCach > NGUONG_SAT_DUONG) {
                dinh = id;
                nodes.push({ id: id, x: diem.x, y: diem.y, type: "diem_giao", ao: true });
                canhNoi.push({
                    id: id + "~vao",
                    a: dinhDuong,
                    b: id,
                    km: kmTiepCan,
                    loai: "tiep_can",
                    svgId: null,
                    hinh: [
                        { x: kq.x, y: kq.y },
                        { x: diem.x, y: diem.y }
                    ]
                });
            }

            diemGiao.push({
                id: id,
                ok: true,
                x: diem.x,
                y: diem.y,
                xDuong: kq.x,
                yDuong: kq.y,
                canh: canh.id,
                t: kq.t,
                khoangCachChieu: kq.khoangCach,
                kmTiepCan: kq.khoangCach > NGUONG_SAT_DUONG ? kmTiepCan : 0,
                dinh: dinh
            });
        });

        const edges = [];

        duLieu.edges.forEach(function (canh) {
            const ds = theoCanh.get(canh.id);

            if (!ds) {
                edges.push(canh);
                return;
            }

            const h = bangHinh.get(canh.id);
            const tong = h.cum[h.cum.length - 1];
            const moc = [{ id: canh.a, s: 0 }]
                .concat(ds.slice().sort(function (p, q) { return p.s - q.s; }))
                .concat([{ id: canh.b, s: tong }]);

            for (let k = 0; k + 1 < moc.length; k++) {
                const dau = moc[k];
                const cuoi = moc[k + 1];

                edges.push({
                    id: canh.id + "~" + (k + 1),
                    a: dau.id,
                    b: cuoi.id,
                    km: canh.km * ((cuoi.s - dau.s) / tong),
                    loai: canh.loai,
                    svgId: canh.svgId,
                    goc: canh.id,
                    hinh: catHinh(h.hinh, h.cum, dau.s, cuoi.s)
                });
            }
        });

        return {
            duLieu: Object.assign({}, duLieu, { nodes: nodes, edges: edges.concat(canhNoi) }),
            diemGiao: diemGiao
        };
    }

    function taoDoThi(duLieu, tuyChon) {
        tuyChon = tuyChon || {};
        const canhBiChan = tuyChon.canhBiChan || new Set();

        let diemGiao = [];

        if (Array.isArray(tuyChon.diemTuyY) && tuyChon.diemTuyY.length > 0) {
            const moRong = moRongDuLieu(duLieu, tuyChon.diemTuyY, tuyChon);
            duLieu = moRong.duLieu;
            diemGiao = moRong.diemGiao;
        }

        const chiSo = new Map();
        duLieu.nodes.forEach(function (nut, i) {
            chiSo.set(nut.id, i);
        });

        const graph = new Graph(duLieu.nodes.length);

        duLieu.edges.forEach(function (canh) {
            if (canhBiChan.has(canh.goc || canh.id)) {
                return;
            }

            const u = chiSo.get(canh.a);
            const v = chiSo.get(canh.b);

            if (u === undefined || v === undefined) {
                return;
            }

            graph.addCanh(u, v, canh.km);
        });

        return {
            graph: graph,
            chiSo: chiSo,
            duLieu: duLieu,
            diemGiao: diemGiao
        };
    }

    function diemTheoLoTrinh(duLieuMoRong, danhSachId, hinhHocCanh) {
        const nutTheoId = layBangNut(duLieuMoRong);
        const canhTheoCap = new Map();

        duLieuMoRong.edges.forEach(function (canh) {
            canhTheoCap.set(canh.a + "|" + canh.b, { canh: canh });
            canhTheoCap.set(canh.b + "|" + canh.a, { canh: canh });
        });

        const kq = [];

        function them(p) {
            const cuoi = kq[kq.length - 1];

            if (!cuoi || Math.hypot(cuoi.x - p.x, cuoi.y - p.y) > 0.5) {
                kq.push({ x: p.x, y: p.y });
            }
        }

        for (let i = 0; i + 1 < danhSachId.length; i++) {
            const a = nutTheoId.get(danhSachId[i]);
            const b = nutTheoId.get(danhSachId[i + 1]);

            if (!a || !b) {
                continue;
            }

            const tim = canhTheoCap.get(danhSachId[i] + "|" + danhSachId[i + 1]);
            let hinh = null;

            if (tim) {
                hinh = tim.canh.hinh || null;

                if (!hinh && typeof hinhHocCanh === "function") {
                    try {
                        hinh = hinhHocCanh(tim.canh);
                    } catch (loi) {
                        hinh = null;
                    }
                }

            }

            if (hinh && hinh.length >= 2) {
                /* Hình lưu theo hướng a→b của cạnh; xoay lại theo hướng đang đi (a→b của cặp). */
                if (khoangCach(hinh[0], a) > khoangCach(hinh[hinh.length - 1], a)) {
                    hinh = hinh.slice().reverse();
                }
                hinh.forEach(them);
            } else {
                them(a);
                them(b);
            }
        }

        return kq;
    }

    window.DoThi = {
        chieuDiemLenCanh: chieuDiemLenCanh,
        moRongDuLieu: moRongDuLieu,
        taoDoThi: taoDoThi,
        diemTheoLoTrinh: diemTheoLoTrinh
    };

})();