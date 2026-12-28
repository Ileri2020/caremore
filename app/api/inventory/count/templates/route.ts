import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getCountProducts } from "@/lib/stock-counts"
import { requireStaffPermission } from "@/lib/staff-permissions"

const productKey = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

const toTemplate = (count: {
  id: string
  date: Date
  note: string | null
  createdAt: Date
  lines: Array<{ productName: string; countOrder: number | null }>
}) => ({
  id: count.id,
  name: count.note?.trim() ?? "",
  date: count.date,
  createdAt: count.createdAt,
  lines: count.lines
    .filter((line) => line.productName.trim())
    .sort((left, right) =>
      (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER)
      || left.productName.localeCompare(right.productName),
    )
    .map((line) => ({ productName: line.productName, countOrder: line.countOrder })),
})

export async function GET(request: Request) {
  const denied = await requireStaffPermission("stockCount")
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (id) {
      const count = await prisma.stockCount.findUnique({
        where: { id },
        include: { lines: true },
      })
      if (!count?.note?.trim() || count.lines.length === 0) {
        return NextResponse.json({ error: "Count table template not found" }, { status: 404 })
      }
      return NextResponse.json(toTemplate(count))
    }

    const counts = await prisma.stockCount.findMany({
      where: { note: { not: null } },
      orderBy: { createdAt: "desc" },
      include: { lines: true },
    })
    return NextResponse.json(
      counts
        .filter((count) => Boolean(count.note?.trim()) && count.lines.length > 0)
        .map(toTemplate),
    )
  } catch (error) {
    console.error("Unable to load stock count templates", error)
    return NextResponse.json({ error: "Unable to load count table templates" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const denied = await requireStaffPermission("stockCount")
  if (denied) return denied
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 })
  }

  try {
    const body: Record<string, unknown> = await request.json()
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid count table template" }, { status: 400 })
    }
    const name = typeof body.name === "string" ? body.name.trim() : ""
    const dateText = typeof body.date === "string" ? body.date.slice(0, 10) : ""
    const date = new Date(`${dateText}T00:00:00.000Z`)
    if (!name) return NextResponse.json({ error: "Enter a name for this count table" }, { status: 400 })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateText) {
      return NextResponse.json({ error: "Enter a valid count date" }, { status: 400 })
    }
    if (!Array.isArray(body.lines)) {
      return NextResponse.json({ error: "Count table products are required" }, { status: 400 })
    }
    const rawLines: unknown[] = body.lines

    const hasCountedLine = rawLines.some((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return false
      const line = value as { countedPcs?: unknown; expiryChanged?: unknown }
      const count = line.countedPcs
      return (typeof count === "number" && Number.isFinite(count))
        || (typeof count === "string" && count.trim() !== "" && Number.isFinite(Number(count)))
        || line.expiryChanged === true
    })
    if (!hasCountedLine) {
      return NextResponse.json({ error: "Enter a physical count or update an expiry before saving this table" }, { status: 400 })
    }

    const requestedLines = rawLines.flatMap((value): string[] => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return []
      const productName = (value as { productName?: unknown }).productName
      return typeof productName === "string" && productName.trim() ? [productName.trim()] : []
    })
    const uniqueNames = [...new Map(requestedLines.map((productName) => [productKey(productName), productName])).values()]
    if (uniqueNames.length === 0) {
      return NextResponse.json({ error: "Add at least one product to this count table" }, { status: 400 })
    }

    const beforeCountDate = new Date(date.getTime() - 1)
    const availableProducts = await getCountProducts(beforeCountDate)
    const productsByName = new Map(availableProducts.map((product) => [product.productKey, product]))
    const unavailableNames = uniqueNames.filter((productName) => !productsByName.has(productKey(productName)))
    if (unavailableNames.length > 0) {
      return NextResponse.json({
        error: `These products are not available for the selected count date: ${unavailableNames.join(", ")}`,
      }, { status: 400 })
    }

    const count = await prisma.stockCount.create({
      data: {
        date,
        note: name,
        createdById: session.user.id,
        staffName: session.user.name || undefined,
        lines: {
          create: uniqueNames.map((productName, index) => {
            const product = productsByName.get(productKey(productName))
            if (!product) throw new Error(`Count product disappeared during save: ${productName}`)
            return {
              ...(product.productId ? { productId: product.productId } : {}),
              productName: product.productName,
              shelfName: product.shelfName || undefined,
              countOrder: index + 1,
              expectedPcs: product.expectedPcs,
              countedPcs: null,
              countedPacks: null,
              expiry: product.expiry,
              packsPerCarton: product.packsPerCarton || undefined,
              piecesPerPack: product.pcsCount || undefined,
            }
          }),
        },
      },
      include: { lines: true },
    })

    return NextResponse.json(toTemplate(count), { status: 201 })
  } catch (error) {
    console.error("Unable to save stock count template", error)
    return NextResponse.json({ error: "Unable to save count table template" }, { status: 500 })
  }
}
