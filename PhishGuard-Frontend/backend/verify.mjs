import { readFileSync } from "node:fs";
import { parseResponse } from "../lib/adapter.ts";

// Không kết nối mạng. Không ghi nội dung phản hồi vào console.
const operations = ["session","register","login","check","report","read","review","account","logout"];
const [action, file] = process.argv.slice(2);
function verify(name, response) {
  parseResponse(response, name);
  console.log("PASS  /" + name);
}
try {
  if (action || file) {
    if (!operations.includes(action) || !file) {
      throw Error("Cú pháp: node --experimental-strip-types backend/verify.mjs check response.json");
    }
    verify(action, JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")));
  } else {
    for (const name of operations) {
      const sample = JSON.parse(readFileSync(new URL("./examples/" + name + ".json", import.meta.url), "utf8"));
      verify(name, sample.response);
    }
  }
} catch (error) {
  console.error(error instanceof SyntaxError ? "JSON không hợp lệ." : error.code ? "Không đọc được tệp." : error.message);
  process.exitCode = 1;
}
