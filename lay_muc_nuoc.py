"""Lấy mực nước 6h, 13h, 16h từ namduongbn.com ghi vào tab Mực nước."""
import os, re, sys, datetime as dt
import requests
from urllib.parse import urljoin
from bs4 import BeautifulSoup

API_KEY = "AIzaSyAHZQqsONvVN9aJjY5ABJ2rWUCztjo6nsE"
PROJECT = "dulieusodien"
# mã điểm đo trên trang nguồn -> ô trong web
POINTS = {"F01277": "vd",     # ĐT Ngụ
          "F01306": "vt_tl",  # Cống Văn Thai, thượng lưu
          "F01333": "vt_hl",  # Cống Văn Thai, hạ lưu
          "F01998": "kv",     # Bể hút Kênh Vàng 2
          "F01314": "nq_tl"}  # Cống số 1, thượng lưu
HOURS = (6, 13, 16)
HE_SO = 1  # đổi thành 0.01 nếu web ghi theo mét (nguồn đang là số nguyên, vd 194)

def parse(html):
    soup = BeautifulSoup(html, "html.parser")
    rows = [(tr, [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"], recursive=False)])
            for tr in soup.find_all("tr")]
    header = max((t for _, t in rows), key=lambda t: sum(bool(re.fullmatch(r"\d{1,2}h", x)) for x in t), default=[])
    hours = []
    for x in header:
        if re.fullmatch(r"\d{1,2}h", x):
            h = int(x[:-1])
            if hours and h >= hours[-1]:
                break
            hours.append(h)
    if not hours:
        if "MÃ SỐ" in soup.get_text().upper():
            sys.exit("Trang nguồn đòi mã số: kiểm tra NAMDUONG_MA.")
        sys.exit("Không tìm thấy dòng giờ: trang nguồn có cấu trúc khác.")
    out, found = {}, set()
    for tr, texts in rows:
        links = " ".join(a.get("href", "") for a in tr.find_all("a"))
        for code, key in POINTS.items():
            if code in found or f"xemchitiet.{code}&" not in links or len(texts) < len(hours) + 2:
                continue
            found.add(code)
            for h, v in zip(hours, texts[-len(hours) - 1:-1]):  # ô cuối là mã điểm đo
                if h in HOURS and re.fullmatch(r"-?\d+(\.\d+)?", v):
                    out[f"{h}h_{key}"] = float(v) * HE_SO
    if not found:
        sys.exit("Không tìm thấy điểm đo nào: trang nguồn có cấu trúc khác.")
    return out

BASE = "http://namduongbn.com/default.aspx"

def dang_nhap(s):
    """Gõ mật khẩu được cấp vào ô trên trang chủ, trả về mã phiên (số sau user=)."""
    r = s.get(BASE + "?user=0&pro=homepage", timeout=60)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    inputs = soup.find_all("input")
    kind = lambda i: (i.get("type") or "text").lower()
    o_ma = next((i for i in inputs if kind(i) == "password" and i.get("name")), None) or \
        next((i for i in inputs if kind(i) == "text" and i.get("name")), None)
    if not o_ma:
        sys.exit(f"Không thấy ô nhập mã. Các ô trên trang: {[(i.get('name'), kind(i)) for i in inputs]}")
    form = o_ma.find_parent("form") or soup.find("form")
    fields = (form or soup).find_all("input")
    data = {i["name"]: i.get("value", "") for i in fields
            if i.get("name") and kind(i) not in ("submit", "button", "image", "checkbox", "radio")}
    data[o_ma["name"]] = os.environ["NAMDUONG_MA"].strip()
    nut = next((i for i in fields if kind(i) in ("submit", "image") and i.get("name")), None)
    if nut and kind(nut) == "submit":
        data[nut["name"]] = nut.get("value", "")
    elif nut:
        data[nut["name"] + ".x"] = data[nut["name"] + ".y"] = "1"
    action = urljoin(r.url, (form.get("action") if form else "") or r.url)
    r2 = s.post(action, data=data, timeout=60)
    r2.raise_for_status()
    codes = [c for c in re.findall(r"user=(\d+)", r2.url + " " + r2.text) if int(c) != 0]
    if not codes:
        sys.exit(f"Đăng nhập trang nguồn không được. Ô đã điền: {o_ma['name']}; "
                 f"có form: {bool(form)}; các ô: {[(i.get('name'), kind(i)) for i in inputs]}")
    return max(set(codes), key=codes.count)

def main():
    today = dt.datetime.now(dt.timezone(dt.timedelta(hours=7))).date()
    s = requests.Session()
    try:  # không in mật khẩu, mã phiên ra log
        user = dang_nhap(s)
    except requests.RequestException as e:
        sys.exit(f"Không mở được trang đăng nhập ({type(e).__name__}).")
    url = (f"http://namduongbn.com/default.aspx?user={user}&pro=ketquado.namduong-xemtatca.xemtheogio"
           f"&mode=view&id1={today:%d/%m/%Y}&id2=0")
    try:  # không in URL ra log vì có mã số
        res = s.get(url, timeout=60)
        res.raise_for_status()
    except requests.RequestException as e:
        sys.exit(f"Không tải được trang nguồn ({type(e).__name__}).")
    values = parse(res.text)
    print(today, "lấy được:", values)
    if os.getenv("CHI_XEM") == "true" or not values:
        return
    r = requests.post(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
                      json={"email": os.environ["BOT_EMAIL"], "password": os.environ["BOT_PASSWORD"],
                            "returnSecureToken": True}, timeout=30)
    if not r.ok:
        sys.exit("Đăng nhập thất bại, kiểm tra BOT_EMAIL và BOT_PASSWORD.")
    auth = {"Authorization": "Bearer " + r.json()["idToken"]}
    doc = (f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/"
           f"artifacts/luongtai_electric/public/data/reports/luongtai_main_nuoc_{today}")
    old = requests.get(doc, headers=auth, timeout=30)
    if old.status_code != 404:
        old.raise_for_status()
    have = old.json().get("fields", {}).get("values", {}).get("mapValue", {}).get("fields", {}) if old.ok else {}
    # chỉ điền ô đang trống, không đè số bạn đã nhập tay
    new = {k: v for k, v in values.items() if have.get(k, {}).get("stringValue", None) == "" or k not in have}
    if not new:
        return print("Không có ô trống nào cần điền.")
    w = requests.patch(doc, headers=auth, timeout=30,
                       params=[("updateMask.fieldPaths", f"values.`{k}`") for k in new],
                       json={"fields": {"values": {"mapValue": {"fields": {k: {"doubleValue": v} for k, v in new.items()}}}}})
    w.raise_for_status()
    print("Đã ghi:", new)

if __name__ == "__main__":
    main()
