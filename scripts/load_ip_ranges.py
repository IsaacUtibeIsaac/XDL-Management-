import csv, gzip, io, os, urllib.request
import psycopg2

AFRICA = ('DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML '
          'MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW').split()
EUROPE = ('AX AL AD AT BY BE BA BG HR CY CZ DK EE FO FI FR DE GI GR GG VA HU IS IE IM IT JE XK LV LI LT LU '
          'MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB TR GE AM AZ').split()
KEEP = set(AFRICA + EUROPE)

SOURCES = [
    ['https://iptoasn.com/data/ip2asn-v4.tsv.gz',
     'https://github.com/pl-strflt/iptoasn/raw/main/data/ip2asn-v4.tsv.gz'],
    ['https://iptoasn.com/data/ip2asn-v6.tsv.gz',
     'https://github.com/pl-strflt/iptoasn/raw/main/data/ip2asn-v6.tsv.gz'],
]


def download(urls):
    for url in urls:
        try:
            print('Downloading', url)
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Winfieldtec ip loader)'})
            return urllib.request.urlopen(req, timeout=300).read()
        except Exception as e:
            print('Failed:', e)
    raise SystemExit('Could not download the IP data.')


out = io.StringIO()
writer = csv.writer(out)
count = 0
for urls in SOURCES:
    text = gzip.decompress(download(urls)).decode('utf-8', errors='replace')
    for line in text.splitlines():
        parts = line.split('\t')
        if len(parts) < 5:
            continue
        start, end, asn, cc, org = parts[:5]
        if asn == '0' or cc not in KEEP:
            continue
        writer.writerow([start, end, asn, cc, org.strip()])
        count += 1

print('Keeping', count, 'ranges for Africa and Europe')
if count < 1000:
    raise SystemExit('Too few ranges, so nothing was changed.')

out.seek(0)
conn = psycopg2.connect(os.environ['SUPABASE_DB_URL'])
try:
    cur = conn.cursor()
    cur.execute('create temp table stage (start_ip text, end_ip text, asn text, country text, org text) on commit drop')
    cur.copy_expert('copy stage from stdin with csv', out)
    cur.execute('delete from ip_ranges')
    cur.execute("insert into ip_ranges (start_ip, end_ip, asn, country, org) "
                "select start_ip::inet, end_ip::inet, nullif(asn, '')::int, country, org from stage")
    conn.commit()
    print('Loaded', count, 'ranges into the database')
finally:
    conn.close()
