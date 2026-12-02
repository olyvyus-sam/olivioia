import urllib.request, json

r = urllib.request.urlopen("http://localhost:8000/api/v1/catalog/public-exams", timeout=8)
data = json.loads(r.read())
print(json.dumps(data, indent=2, ensure_ascii=False))
