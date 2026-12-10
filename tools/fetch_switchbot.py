"""SwitchBot API v1.1 から温湿度計プラス(MeterPlus)の温度・湿度を取得して JSON に保存する。

GitHub Actions から実行する想定:
    SWITCHBOT_TOKEN=... SWITCHBOT_SECRET=... python3 tools/fetch_switchbot.py ondo/data.json

保存するのは temperature / humidity / updated_at の3つだけ。
トークン・シークレット・デバイスID はログにもファイルにも出さない。
(エラー時も API の応答本文は表示しない: デバイスIDなどが含まれる可能性があるため)
"""
import base64
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone

API = "https://api.switch-bot.com/v1.1"
# 温湿度計プラスを優先し、見つからなければ他の温湿度計を使う
PREFERRED = "meterplus"
FALLBACK = ("meter", "meterpro", "meterpro(co2)", "woiosensor", "hub2")


def fail(msg):
    print(f"エラー: {msg}", file=sys.stderr)
    sys.exit(1)


def mask(value):
    """GitHub Actions のログで値を *** に置き換えるよう登録する(コマンド行自体はログに出ない)"""
    if value and os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::add-mask::{value}")


def request(path, token, secret):
    t = str(int(time.time() * 1000))
    nonce = uuid.uuid4().hex
    sign = base64.b64encode(
        hmac.new(secret.encode(), f"{token}{t}{nonce}".encode(), hashlib.sha256).digest()
    ).decode()
    req = urllib.request.Request(API + path, headers={
        "Authorization": token,
        "sign": sign,
        "t": t,
        "nonce": nonce,
        "Content-Type": "application/json; charset=utf8",
    })
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            data = json.load(res)
    except urllib.error.HTTPError as e:
        fail(f"SwitchBot API が HTTP {e.code} を返しました(トークン/シークレットを確認してください)")
    except (urllib.error.URLError, TimeoutError):
        fail("SwitchBot API に接続できませんでした")
    except ValueError:
        fail("SwitchBot API の応答を読めませんでした")
    if data.get("statusCode") != 100:
        fail(f"SwitchBot API エラー statusCode={data.get('statusCode')} message={data.get('message')}")
    return data.get("body") or {}


def norm(device_type):
    return str(device_type or "").replace(" ", "").lower()


def find_meter(devices):
    for wanted in (PREFERRED, *FALLBACK):
        for d in devices:
            if norm(d.get("deviceType")) == wanted and d.get("deviceId"):
                return d
    return None


def main():
    if len(sys.argv) != 2:
        fail("使い方: fetch_switchbot.py <出力JSONのパス>")
    out = sys.argv[1]
    token = os.environ.get("SWITCHBOT_TOKEN", "").strip()
    secret = os.environ.get("SWITCHBOT_SECRET", "").strip()
    if not token or not secret:
        fail("SWITCHBOT_TOKEN / SWITCHBOT_SECRET が設定されていません")
    mask(token)
    mask(secret)

    devices = request("/devices", token, secret).get("deviceList") or []
    for d in devices:
        mask(d.get("deviceId"))
    meter = find_meter(devices)
    if not meter:
        types = sorted({str(d.get("deviceType")) for d in devices})
        fail(f"温湿度計が見つかりません(見つかった種類: {', '.join(types) or 'なし'})。"
             "SwitchBot アプリでクラウドサービスが有効か確認してください")
    if norm(meter.get("deviceType")) != PREFERRED:
        print(f"注意: MeterPlus が無いため {meter.get('deviceType')} を使います")

    status = request(f"/devices/{meter['deviceId']}/status", token, secret)
    temp, hum = status.get("temperature"), status.get("humidity")
    if not isinstance(temp, (int, float)) or not isinstance(hum, (int, float)):
        fail("温度・湿度の値を取得できませんでした")

    data = {
        "temperature": round(float(temp), 1),
        "humidity": round(float(hum)),
        "updated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"取得しました: {data['temperature']}℃ / {data['humidity']}%")


if __name__ == "__main__":
    main()
