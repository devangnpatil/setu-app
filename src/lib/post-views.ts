import type { Db, ObjectId } from "mongodb";
import type { PostViewRecord } from "@/lib/types";

export async function getPostViewCounts(
  db: Db,
  postIds: ObjectId[],
) {
  if (postIds.length === 0) return new Map<string, number>();

  const counts = await db
    .collection<PostViewRecord>("postViews")
    .aggregate<{ _id: ObjectId; count: number }>([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: "$postId", count: { $sum: 1 } } },
    ])
    .toArray();

  return new Map(
    counts.map((item) => [item._id.toString(), item.count]),
  );
}
