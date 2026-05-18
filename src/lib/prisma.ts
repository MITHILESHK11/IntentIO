import { getCollection, toObjectId, mapDoc, mapDocs } from "./mongodb";

// Pure MongoDB Native Driver query wrapper that mimics the Prisma Client API
const prismaModel = (collectionName: string) => {
  const getCol = () => getCollection(collectionName);

  return {
    async findUnique(args: any) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else if (k === "email") {
            query.email = args.where.email;
          } else {
            query[k] = args.where[k];
          }
        }
      }
      const res = await col.findOne(query);
      return mapDoc(res);
    },

    async findFirst(args: any = {}) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else {
            query[k] = args.where[k];
          }
        }
      }
      const res = await col.findOne(query);
      return mapDoc(res);
    },

    async findMany(args: any = {}) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (args.where[k] && typeof args.where[k] === "object") {
            if ("in" in args.where[k]) {
              query[k] = {
                $in: args.where[k].in.map((x: any) =>
                  k === "id" || k === "userId" || k === "managerId" || k === "departmentId"
                    ? toObjectId(x)
                    : x
                ),
              };
            } else if ("not" in args.where[k]) {
              const notVal = args.where[k].not;
              query[k] = {
                $ne:
                  k === "id" || k === "userId" || k === "managerId" || k === "departmentId"
                    ? toObjectId(notVal)
                    : notVal,
              };
            } else if ("contains" in args.where[k]) {
              query[k] = { $regex: args.where[k].contains, $options: "i" };
            }
          } else if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else if (k === "userId" || k === "managerId" || k === "departmentId") {
            query[k] = toObjectId(args.where[k]);
          } else {
            query[k] = args.where[k];
          }
        }
      }
      let cursor = col.find(query);
      if (args.orderBy) {
        const sortField = Object.keys(args.orderBy)[0];
        const sortOrder = args.orderBy[sortField] === "desc" ? -1 : 1;
        cursor = cursor.sort({ [sortField === "id" ? "_id" : sortField]: sortOrder });
      }
      if (args.take) {
        cursor = cursor.limit(args.take);
      }
      const res = await cursor.toArray();
      return mapDocs(res);
    },

    async count(args: any = {}) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else if (k === "userId" || k === "managerId" || k === "departmentId") {
            query[k] = toObjectId(args.where[k]);
          } else {
            query[k] = args.where[k];
          }
        }
      }
      return await col.countDocuments(query);
    },

    async create(args: any) {
      const col = await getCol();
      const data = { ...args.data };

      if (data.id) {
        data._id = data.id === "global_settings" ? "global_settings" : toObjectId(data.id);
        delete data.id;
      }
      if (data.userId) data.userId = toObjectId(data.userId);
      if (data.managerId) data.managerId = toObjectId(data.managerId);
      if (data.departmentId) data.departmentId = toObjectId(data.departmentId);
      if (data.primaryOwnerId) data.primaryOwnerId = toObjectId(data.primaryOwnerId);
      if (data.linkedFromId) data.linkedFromId = toObjectId(data.linkedFromId);

      if (data.achievements && typeof data.achievements === "object") {
        data.achievements = JSON.stringify(data.achievements);
      }
      if (data.notificationPreferences && typeof data.notificationPreferences === "object") {
        data.notificationPreferences = JSON.stringify(data.notificationPreferences);
      }
      if (data.escalationGraceDays && typeof data.escalationGraceDays === "object") {
        data.escalationGraceDays = JSON.stringify(data.escalationGraceDays);
      }

      data.createdAt = new Date();
      data.updatedAt = new Date();

      const res = await col.insertOne(data);
      return mapDoc({ _id: res.insertedId, ...data });
    },

    async update(args: any) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        if (args.where.id) query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
        else if (args.where.email) query.email = args.where.email;
      }
      const data = { ...args.data };

      if (data.userId) data.userId = toObjectId(data.userId);
      if (data.managerId) data.managerId = toObjectId(data.managerId);
      if (data.departmentId) data.departmentId = toObjectId(data.departmentId);

      if (data.achievements && typeof data.achievements === "object") {
        data.achievements = JSON.stringify(data.achievements);
      }
      if (data.notificationPreferences && typeof data.notificationPreferences === "object") {
        data.notificationPreferences = JSON.stringify(data.notificationPreferences);
      }
      if (data.escalationGraceDays && typeof data.escalationGraceDays === "object") {
        data.escalationGraceDays = JSON.stringify(data.escalationGraceDays);
      }

      data.updatedAt = new Date();

      await col.updateOne(query, { $set: data });
      const updated = await col.findOne(query);
      return mapDoc(updated);
    },

    async updateMany(args: any) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else if (k === "userId" || k === "managerId" || k === "departmentId") {
            query[k] = toObjectId(args.where[k]);
          } else {
            query[k] = args.where[k];
          }
        }
      }
      const data = { ...args.data };
      data.updatedAt = new Date();

      const res = await col.updateMany(query, { $set: data });
      return { count: res.modifiedCount };
    },

    async delete(args: any) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        if (args.where.id) query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
      }
      const existing = await col.findOne(query);
      await col.deleteOne(query);
      return mapDoc(existing);
    },

    async deleteMany(args: any = {}) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        for (const k of Object.keys(args.where)) {
          if (k === "id") {
            query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
          } else if (k === "userId" || k === "managerId" || k === "departmentId") {
            query[k] = toObjectId(args.where[k]);
          } else {
            query[k] = args.where[k];
          }
        }
      }
      const res = await col.deleteMany(query);
      return { count: res.deletedCount };
    },

    async upsert(args: any) {
      const col = await getCol();
      const query: any = {};
      if (args.where) {
        if (args.where.id) {
          query._id = args.where.id === "global_settings" ? "global_settings" : toObjectId(args.where.id);
        } else if (args.where.email) {
          query.email = args.where.email;
        }
      }
      const existing = await col.findOne(query);
      if (existing) {
        const updateData = { ...args.update };
        if (updateData.achievements && typeof updateData.achievements === "object") {
          updateData.achievements = JSON.stringify(updateData.achievements);
        }
        if (updateData.notificationPreferences && typeof updateData.notificationPreferences === "object") {
          updateData.notificationPreferences = JSON.stringify(updateData.notificationPreferences);
        }
        if (updateData.escalationGraceDays && typeof updateData.escalationGraceDays === "object") {
          updateData.escalationGraceDays = JSON.stringify(updateData.escalationGraceDays);
        }
        updateData.updatedAt = new Date();
        await col.updateOne(query, { $set: updateData });
        const res = await col.findOne(query);
        return mapDoc(res);
      } else {
        const createData = { ...args.create };
        if (createData.id) {
          createData._id = createData.id === "global_settings" ? "global_settings" : toObjectId(createData.id);
          delete createData.id;
        }
        if (createData.userId) createData.userId = toObjectId(createData.userId);
        if (createData.managerId) createData.managerId = toObjectId(createData.managerId);
        if (createData.departmentId) createData.departmentId = toObjectId(createData.departmentId);

        if (createData.achievements && typeof createData.achievements === "object") {
          createData.achievements = JSON.stringify(createData.achievements);
        }
        if (createData.notificationPreferences && typeof createData.notificationPreferences === "object") {
          createData.notificationPreferences = JSON.stringify(createData.notificationPreferences);
        }
        if (createData.escalationGraceDays && typeof createData.escalationGraceDays === "object") {
          createData.escalationGraceDays = JSON.stringify(createData.escalationGraceDays);
        }

        createData.createdAt = new Date();
        createData.updatedAt = new Date();

        const insertRes = await col.insertOne(createData);
        return mapDoc({ _id: insertRes.insertedId, ...createData });
      }
    },
  };
};

export const prisma = {
  user: prismaModel("User"),
  department: prismaModel("Department"),
  goal: prismaModel("Goal"),
  auditLog: prismaModel("AuditLog"),
  notification: prismaModel("Notification"),
  settings: prismaModel("Settings"),
  account: prismaModel("Account"),
  session: prismaModel("Session"),
  verificationToken: prismaModel("VerificationToken"),
  $connect: async () => {},
  $disconnect: async () => {},
};
