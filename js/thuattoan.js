function DuongDi(dinhTruoc, dinhDich) {
    const duong = [];
    let dinh = dinhDich;
    let dem = 0;
    while (dinh !== -1 && dem <= dinhTruoc.length) {
        duong.push(dinh);
        dinh = dinhTruoc[dinh];
        dem++;
    }
    return duong.reverse();
}

function dijkstra(graph, dinhNguon, tuyChon) {
    tuyChon = tuyChon || {};

    const sodinh = graph.sodinh;
    const matranke = graph.matranke;
    const khoangCach = new Array(sodinh).fill(Infinity);
    const daChot = new Array(sodinh).fill(false);
    const dinhTruoc = new Array(sodinh).fill(-1);
    const cacBuoc = [];

    khoangCach[dinhNguon] = 0;

    for (let buoc = 0; buoc < sodinh; buoc++) {
        let u = -1;
        let nhoNhat = Infinity;

        for (let v = 0; v < sodinh; v++) {
            if (!daChot[v] && khoangCach[v] < nhoNhat) {
                nhoNhat = khoangCach[v];
                u = v;
            }
        }

        if (u === -1) {
            break;
        }

        daChot[u] = true;

        for (let v = 0; v < sodinh; v++) {
            if (daChot[v] || matranke[u][v] <= 0) {
                continue;
            }

            const khoangCachMoi = khoangCach[u] + matranke[u][v];

            if (khoangCachMoi < khoangCach[v]) {
                khoangCach[v] = khoangCachMoi;
                dinhTruoc[v] = u;
            }
        }

        if (tuyChon.ghiBuoc) {
            cacBuoc.push({
                buoc: buoc + 1,
                u: u,
                daChot: daChot.slice(),
                khoangCach: khoangCach.slice()
            });
        }
    }

    if (tuyChon.inKetQua !== false) {
        for (let i = 0; i < sodinh; i++) {
            const duong = DuongDi(dinhTruoc, i);
            const loTrinh = khoangCach[i] === Infinity ? "Khong co duong di" : duong.join("->");
            console.log("Den dinh " + i + ", khoang cach: " + khoangCach[i] + ", lo trinh: " + loTrinh);
        }
    }

    return {
        khoangCach: khoangCach,
        dinhTruoc: dinhTruoc,
        cacBuoc: cacBuoc
    };
}

function chuanHoaDiem(cacDich, diemTuyY) {
    const ids = [];
    const diem = Array.isArray(diemTuyY) ? diemTuyY.slice() : [];
    const daCo = new Set(diem.map(function (d) { return String(d.id); }));

    (Array.isArray(cacDich) ? cacDich : []).forEach(function (d) {
        if (d !== null && typeof d === "object") {
            if (!daCo.has(String(d.id))) {
                diem.push(d);
                daCo.add(String(d.id));
            }
            ids.push(String(d.id));
        } else {
            ids.push(d);
        }
    });

    return { ids: ids, diem: diem };
}

function taoDoThi(duLieu, tuyChon) {
    if (!window.DoThi) {
        throw new Error("Chưa nạp js/dothi.js trước js/thuattoan.js.");
    }

    return window.DoThi.taoDoThi(duLieu, tuyChon);
}

function layDuongVaMa(doThi, dinhTruoc, v) {
    return DuongDi(dinhTruoc, v).map(function (i) {
        return doThi.duLieu.nodes[i].id;
    });
}

function timDuongNgan(duLieu, nguonId, dichId, tuyChon) {
    tuyChon = Object.assign({}, tuyChon);

    const nguon = chuanHoaDiem([nguonId, dichId], tuyChon.diemTuyY);
    tuyChon.diemTuyY = nguon.diem;

    const doThi = taoDoThi(duLieu, tuyChon);
    const maNguon = nguon.ids[0];
    const maDich = nguon.ids[1];

    const layDinh = function (id) {
        const g = doThi.diemGiao.find(function (d) { return d.id === id; });
        return g ? (g.ok ? g.dinh : null) : id;
    };

    const u = doThi.chiSo.get(layDinh(maNguon));
    const v = doThi.chiSo.get(layDinh(maDich));

    if (u === undefined || v === undefined) {
        return {
            ok: false,
            loi: "Mã nút không có trong dữ liệu hoặc điểm nằm quá xa đường: " + maNguon + " → " + maDich
        };
    }

    const kq = dijkstra(doThi.graph, u, { inKetQua: false });

    if (!isFinite(kq.khoangCach[v])) {
        return {
            ok: false,
            loi: "Không còn đường tới " + maDich
        };
    }

    return {
        ok: true,
        duong: layDuongVaMa(doThi, kq.dinhTruoc, v),
        km: kq.khoangCach[v],
        duLieu: doThi.duLieu,
        diemGiao: doThi.diemGiao
    };
}

function timLoTrinh(duLieu, khoId, cacDich, tuyChon) {
    tuyChon = Object.assign({}, tuyChon);

    const nguon = chuanHoaDiem(cacDich, tuyChon.diemTuyY);
    tuyChon.diemTuyY = nguon.diem;

    const doThi = taoDoThi(duLieu, tuyChon);
    const chiSo = doThi.chiSo;
    const graph = doThi.graph;

    const diemGiaoTheoId = new Map();
    doThi.diemGiao.forEach(function (d) {
        diemGiaoTheoId.set(d.id, d);
    });

    const khongToiDuoc = [];
    const diemLoi = [];

    const conLai = new Map();

    nguon.ids.forEach(function (id) {
        if (id === khoId) {
            return;
        }

        const g = diemGiaoTheoId.get(id);

        if (g && !g.ok) {
            khongToiDuoc.push(id);
            diemLoi.push({ id: id, loi: g.loi });
            return;
        }

        const v = chiSo.get(g ? g.dinh : id);

        if (v === undefined) {
            khongToiDuoc.push(id);
            diemLoi.push({ id: id, loi: "Mã nút không có trong dữ liệu: " + id });
            return;
        }

        conLai.set(id, v);
    });

    const ketQuaRong = function (loi) {
        return {
            ok: false,
            loi: loi,
            khuc: [],
            tongKm: 0,
            khongToiDuoc: khongToiDuoc,
            diemLoi: diemLoi,
            duLieu: doThi.duLieu,
            diemGiao: doThi.diemGiao
        };
    };

    if (conLai.size === 0) {
        return ketQuaRong(diemLoi.length > 0
            ? diemLoi[0].loi
            : "Chưa chọn điểm giao hàng nào.");
    }

    const uBatDau = chiSo.get(khoId);

    if (uBatDau === undefined) {
        conLai.forEach(function (v, id) {
            khongToiDuoc.push(id);
        });
        return ketQuaRong("Không tìm thấy Kho trong dữ liệu.");
    }

    const khuc = [];
    let tongKm = 0;
    let u = uBatDau;
    let idCuoi = khoId;

    while (conLai.size > 0) {
        const kq = dijkstra(graph, u, { inKetQua: false });

        let ganNhat = -1;
        let idGanNhat = null;
        let kmNhoNhat = Infinity;

        conLai.forEach(function (v, id) {
            if (kq.khoangCach[v] < kmNhoNhat) {
                kmNhoNhat = kq.khoangCach[v];
                ganNhat = v;
                idGanNhat = id;
            }
        });

        if (ganNhat === -1 || !isFinite(kmNhoNhat)) {
            conLai.forEach(function (v, id) {
                khongToiDuoc.push(id);
            });
            break;
        }

        khuc.push({
            tu: idCuoi,
            den: idGanNhat,
            duong: layDuongVaMa(doThi, kq.dinhTruoc, ganNhat),
            km: kmNhoNhat
        });

        tongKm += kmNhoNhat;
        conLai.delete(idGanNhat);
        u = ganNhat;
        idCuoi = idGanNhat;
    }

    if (khuc.length === 0) {
        return ketQuaRong("Không còn đường tới điểm giao hàng nào.");
    }

    const ketQua = {
        ok: true,
        khuc: khuc,
        tongKm: tongKm,
        khongToiDuoc: khongToiDuoc,
        diemLoi: diemLoi,
        duLieu: doThi.duLieu,
        diemGiao: doThi.diemGiao
    };

    if (tuyChon.quayVe) {
        const kq = dijkstra(graph, u, { inKetQua: false });
        const vKho = uBatDau;

        if (isFinite(kq.khoangCach[vKho])) {
            khuc.push({
                tu: idCuoi,
                den: khoId,
                duong: layDuongVaMa(doThi, kq.dinhTruoc, vKho),
                km: kq.khoangCach[vKho]
            });
            ketQua.tongKm += kq.khoangCach[vKho];
        } else {
            ketQua.loiQuayVe = "Không còn đường về Kho.";
        }
    }

    return ketQua;
}

window.Thuattoan = {
    DuongDi: DuongDi,
    dijkstra: dijkstra,
    taoDoThi: taoDoThi,
    timDuongNgan: timDuongNgan,
    timLoTrinh: timLoTrinh,
    chieuDiem: function (duLieu, diem, tuyChon) {
        return window.DoThi.chieuDiemLenCanh(duLieu, diem, tuyChon);
    }
};