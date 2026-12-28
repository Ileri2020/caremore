import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval";

const PAGE_SIZE = 30;
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const UNREVIEWED_FILTER = {
    OR: [
        { imageReviewStatus: null },
        { imageReviewStatus: { isSet: false } },
    ],
};

async function requireAdmin() {
    const session = await auth();
    return session?.user?.role?.trim().toLowerCase() === "admin";
}

export async function GET(request: Request) {
    if (!(await requireAdmin())) {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get("cursor");
    if (cursor && !OBJECT_ID_PATTERN.test(cursor)) {
        return NextResponse.json({ error: "Invalid product cursor." }, { status: 400 });
    }

    try {
        const products = await prisma.product.findMany({
            where: {
                storeType: "SUPERMARKET",
                ...UNREVIEWED_FILTER,
            },
            orderBy: { id: "asc" },
            take: PAGE_SIZE + 1,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            include: { category: true, brand: true, stock: { where: APPROVED_STOCK_WHERE } },
        });
        const hasMore = products.length > PAGE_SIZE;
        const page = hasMore ? products.slice(0, PAGE_SIZE) : products;

        return NextResponse.json({
            products: page,
            nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
        });
    } catch (error) {
        console.error("Unable to load supermarket image reviews:", error);
        return NextResponse.json({ error: "Unable to load image review products." }, { status: 500 });
    }
}

export async function POST(request: Request) {
    if (!(await requireAdmin())) {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    let body: Record<string, unknown>;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    if (!Array.isArray(body.reviews) || body.reviews.length < 1 || body.reviews.length > 10) {
        return NextResponse.json({ error: "Submit between 1 and 10 product image reviews." }, { status: 400 });
    }

    const reviews: { productId: string; status: "ACCEPTED" | "REJECTED" }[] = [];
    for (const review of body.reviews) {
        if (
            !review ||
            typeof review !== "object" ||
            !("productId" in review) ||
            !("status" in review) ||
            typeof review.productId !== "string" ||
            !OBJECT_ID_PATTERN.test(review.productId) ||
            (review.status !== "ACCEPTED" && review.status !== "REJECTED")
        ) {
            return NextResponse.json({ error: "Each review needs a valid product ID and decision." }, { status: 400 });
        }
        reviews.push({ productId: review.productId, status: review.status });
    }

    const productIds = reviews.map((review) => review.productId);
    if (new Set(productIds).size !== productIds.length) {
        return NextResponse.json({ error: "A product can only be reviewed once per batch." }, { status: 400 });
    }

    try {
        const supermarketProducts = await prisma.product.findMany({
            where: { id: { in: productIds }, storeType: "SUPERMARKET" },
            select: { id: true },
        });
        if (supermarketProducts.length !== reviews.length) {
            return NextResponse.json({ error: "One or more products are not in the supermarket catalog." }, { status: 400 });
        }

        let saved = 0;
        for (const status of ["ACCEPTED", "REJECTED"] as const) {
            const ids = reviews.filter((review) => review.status === status).map((review) => review.productId);
            if (ids.length === 0) continue;

            const result = await prisma.product.updateMany({
                where: {
                    id: { in: ids },
                    storeType: "SUPERMARKET",
                    ...UNREVIEWED_FILTER,
                },
                data: { imageReviewStatus: status },
            });
            saved += result.count;
        }

        return NextResponse.json({ saved, alreadyReviewed: reviews.length - saved });
    } catch (error) {
        console.error("Unable to save supermarket image reviews:", error);
        return NextResponse.json({ error: "Unable to save these image reviews. Please retry." }, { status: 500 });
    }
}
