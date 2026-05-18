import { MongoClient, ObjectId } from "mongodb";
import crypto from "crypto";
import dns from "dns";

try {
  dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);
} catch (e) {
  console.warn("Custom DNS server override failed:", e);
}

if (!process.env.DATABASE_URL) {
  throw new Error("Please add your DATABASE_URL to .env");
}

let uri = process.env.DATABASE_URL.replace(/^['"]|['"]$/g, "");

// Automatically rewrite mongodb+srv to standard multi-host direct port format to bypass local network DNS SRV query limitations
if (uri.startsWith("mongodb+srv://")) {
  const match = uri.match(/^mongodb\+srv:\/\/([^:]+):([^@]+)@([^/]+)\/([^?]+)?(.*)$/);
  if (match) {
    const [_, user, pass, host, dbName, query] = match;
    if (host.includes("intentio.zkdbw57.mongodb.net")) {
      const standardHosts = [
        "ac-ikqtoes-shard-00-00.zkdbw57.mongodb.net:27017",
        "ac-ikqtoes-shard-00-01.zkdbw57.mongodb.net:27017",
        "ac-ikqtoes-shard-00-02.zkdbw57.mongodb.net:27017"
      ].join(",");
      const cleanDbName = dbName ? dbName.split("?")[0] : "intentio";
      uri = `mongodb://${user}:${pass}@${standardHosts}/${cleanDbName}?ssl=true&authSource=admin${query ? query.replace("?", "&") : ""}`;
    }
  }
}

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

const globalWithMongo = global as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
};

if (process.env.NODE_ENV === "development") {
  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  client = new MongoClient(uri);
  clientPromise = client.connect();
}

export default clientPromise;

export async function getDb() {
  const conn = await clientPromise;
  return conn.db("intentio");
}

export async function getCollection(name: string) {
  const db = await getDb();
  return db.collection(name);
}

export function toObjectId(str: string): ObjectId {
  if (/^[0-9a-fA-F]{24}$/.test(str)) {
    return new ObjectId(str);
  }
  const hash = crypto.createHash("md5").update(str).digest("hex").slice(0, 24);
  return new ObjectId(hash);
}

// Convert MongoDB document fields for UI compatibility (e.g. mapping _id to id and serialization safety)
export function mapDoc(doc: any): any {
  if (doc === null || doc === undefined) return doc;

  // If it's a MongoDB ObjectId (or has toHexString/toString method and is not a string)
  if (typeof doc === 'object' && doc.constructor && (doc.constructor.name === 'ObjectId' || doc instanceof ObjectId)) {
    return doc.toString();
  }

  // If it's a Date, convert to ISO string
  if (doc instanceof Date) {
    return doc.toISOString();
  }

  // If it's an Array, map over it recursively
  if (Array.isArray(doc)) {
    return doc.map(mapDoc);
  }

  // If it's a plain object (excluding Date, ObjectId, etc.)
  if (typeof doc === 'object') {
    const serialized: any = {};
    for (const key of Object.keys(doc)) {
      const val = doc[key];
      if (key === '_id') {
        serialized.id = val ? val.toString() : val;
      } else {
        // Recursively serialize
        serialized[key] = mapDoc(val);
      }
    }
    return serialized;
  }

  return doc;
}

export function mapDocs(docs: any[]) {
  if (!docs || !Array.isArray(docs)) return [];
  return docs.map(mapDoc);
}

