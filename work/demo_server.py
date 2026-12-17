from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1] / "admin" / "dist"

products = [
    {"_id":"p1","name":"Whole Chicken","category":"Fresh Chicken","price":260,"unit":"kg","stock":18,"lowStockAt":5,"active":True,"description":"Fresh, cleaned and ready for your kitchen."},
    {"_id":"p2","name":"Chicken Curry Cut","category":"Cuts & Curry","price":290,"unit":"kg","stock":3,"lowStockAt":5,"active":True,"description":"A homestyle mix, cut fresh to order."},
    {"_id":"p3","name":"Boneless Chicken","category":"Cuts & Curry","price":420,"unit":"kg","stock":9,"lowStockAt":4,"active":True,"description":"Tender boneless pieces, prepared fresh."},
    {"_id":"p4","name":"Pepper Chicken Marinade","category":"Marinated","price":350,"unit":"kg","stock":2,"lowStockAt":4,"active":True,"description":"Peppery house marinade, ready to cook."},
    {"_id":"p5","name":"Chicken Liver","category":"Offal","price":180,"unit":"kg","stock":7,"lowStockAt":3,"active":True,"description":"Fresh liver, cleaned and packed in-store."},
    {"_id":"p6","name":"Farm Eggs","category":"Eggs","price":95,"unit":"dozen","stock":24,"lowStockAt":6,"active":True,"description":"A fresh dozen for the family."},
]
orders = [
    {"_id":"o1","orderNumber":"ACC28410351","customer":{"name":"Kavitha R."},"items":[{"name":"Whole Chicken","quantity":1}],"total":300,"status":"out_for_delivery","address":{"line1":"Sample delivery address, Hosur","location":{"lat":12.7409,"lng":77.8253}},"createdAt":"2026-09-30T10:35:00Z"},
    {"_id":"o2","orderNumber":"ACC28410342","customer":{"name":"Arun Kumar"},"items":[{"name":"Chicken Curry Cut","quantity":1},{"name":"Farm Eggs","quantity":1}],"total":425,"status":"preparing","address":{"line1":"Sample customer address, Hosur"},"createdAt":"2026-09-30T10:12:00Z"},
    {"_id":"o3","orderNumber":"ACC28410319","customer":{"name":"Meena S."},"items":[{"name":"Boneless Chicken","quantity":1}],"total":420,"status":"ready","address":{"line1":"Sample delivery address, Hosur","location":{"lat":12.7351,"lng":77.8292}},"createdAt":"2026-09-30T09:42:00Z"},
    {"_id":"o4","orderNumber":"ACC28410288","customer":{"name":"Suresh B."},"items":[{"name":"Pepper Chicken Marinade","quantity":1}],"total":350,"status":"delivered","address":{"line1":"Sample customer address, Hosur"},"createdAt":"2026-09-30T09:10:00Z"},
]

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, value, status=200):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/portal":
            page = (ROOT / "index.html").read_text(encoding="utf-8")
            page = page.replace("</head>", "<script>localStorage.setItem('acc-token','local-demo-token')</script></head>")
            data = page.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if path in ("/customer", "/customer/"):
            page = (Path(__file__).parent / "customer_demo.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            self.wfile.write(page)
            return
        if path == "/api/auth/me":
            return self.send_json({"user":{"id":"demo-admin","name":"Store Admin","phone":"9000000000","role":"admin"}})
        if path == "/api/admin/dashboard":
            return self.send_json({"stats":{"todayOrders":18,"todayRevenue":12750,"products":len(products),"customers":248,"lowStockCount":2},"lowStock":[products[1],products[3]],"recent":orders[:4],"chart":[{"date":"2026-09-24","orders":9,"revenue":5840},{"date":"2026-09-25","orders":13,"revenue":8920},{"date":"2026-09-26","orders":11,"revenue":7450},{"date":"2026-09-27","orders":17,"revenue":11800},{"date":"2026-09-28","orders":14,"revenue":9760},{"date":"2026-09-29","orders":21,"revenue":14350},{"date":"2026-09-30","orders":18,"revenue":12750}]})
        if path == "/api/admin/orders":
            return self.send_json({"orders":orders})
        if path == "/api/admin/products":
            return self.send_json({"products":products})
        if path == "/api/admin/inventory":
            return self.send_json({"inventory":[{"_id":"i1","product":{"name":"Chicken Curry Cut","unit":"kg"},"type":"in","quantity":12,"reason":"Morning delivery","createdAt":"2026-09-30T08:15:00Z"},{"_id":"i2","product":{"name":"Whole Chicken","unit":"kg"},"type":"out","quantity":2,"reason":"Order reservation","createdAt":"2026-09-30T08:45:00Z"}]})
        if path == "/api/admin/customers":
            return self.send_json({"customers":[{"_id":"c1","name":"Kavitha R.","phone":"9876543210","createdAt":"2026-09-14T10:00:00Z","addresses":[{}]},{"_id":"c2","name":"Arun Kumar","phone":"9876501234","createdAt":"2026-08-24T10:00:00Z","addresses":[{},{}]},{"_id":"c3","name":"Meena S.","phone":"9876511111","createdAt":"2026-07-04T10:00:00Z","addresses":[]}]})
        if path == "/api/admin/delivery-agents":
            return self.send_json({"agents":[{"_id":"d1","name":"Ravi","phone":"9876500001"}]})
        return super().do_GET()

    def do_POST(self):
        if self.path == "/api/auth/login":
            return self.send_json({"token":"local-demo-token","user":{"id":"demo-admin","name":"Store Admin","phone":"9000000000","role":"admin"}})
        if self.path.startswith("/api/"):
            return self.send_json({"message":"Saved in local demo only"}, 201)
        self.send_error(404)

    def do_PATCH(self):
        if self.path.startswith("/api/"):
            return self.send_json({"message":"Updated in local demo only"})
        self.send_error(404)

    def do_DELETE(self):
        if self.path.startswith("/api/"):
            return self.send_json({"message":"Archived in local demo only"})
        self.send_error(404)

    def log_message(self, fmt, *args):
        pass

ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
