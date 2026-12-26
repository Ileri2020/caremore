import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { resolveStockProducts } from "@/lib/stock-input"
import { requireStaffPermission } from "@/lib/staff-permissions"
import { handleUpload } from "@/app/api/file/cloudinary"

const MAX_IMAGE_SIZE = 8 * 1024 * 1024

export async function POST(request: Request) {
  const denied = await requireStaffPermission("inputStock")
  if (denied) return denied

  try {
    const body = await request.json()
    const productName = typeof body.productName === "string" ? body.productName.trim() : ""
    const image = typeof body.image === "string" ? body.image : ""
    const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)

    if (!productName || !match) {
      return NextResponse.json({ error: "Provide a product name and a JPEG, PNG, or WebP image." }, { status: 400 })
    }
    if (Buffer.byteLength(match[1], "base64") > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "Image must be 8 MB or smaller." }, { status: 413 })
    }

    const products = await resolveStockProducts([productName], true)
    const product = products.get(productName.replace(/\s+/g, " ").trim().toLowerCase())
    if (!product) {
      return NextResponse.json({ error: "Unable to create or find the selected product." }, { status: 400 })
    }

    const upload = await handleUpload(image)
    const current = await prisma.product.findUnique({
      where: { id: product.id },
      select: { images: true },
    })
    if (!current) {
      return NextResponse.json({ error: "Product was not found after image upload." }, { status: 404 })
    }

    const imageUrl = upload.secure_url
    await prisma.product.update({
      where: { id: product.id },
      data: { images: [imageUrl, ...current.images.filter((image) => image !== imageUrl)] },
    })
    return NextResponse.json({ imageUrl })
  } catch (error) {
    console.error("Unable to save stock product image", error)
    const message = error instanceof Error ? error.message : ""
    const status = message.includes("duplicate catalog") ? 400 : 500
    return NextResponse.json(
      { error: status === 400 ? message : "Unable to upload and save product image." },
      { status },
    )
  }
}
