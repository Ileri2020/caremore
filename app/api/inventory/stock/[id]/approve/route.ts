import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role?.trim().toLowerCase() !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 })
  }

  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid stock purchase id" }, { status: 400 })
  }

  try {
    const inventory = await prisma.inventory.findUnique({
      where: { id },
      select: { id: true, type: true, approvalStatus: true },
    })
    if (!inventory || inventory.type !== "stock") {
      return NextResponse.json({ error: "Stock purchase not found" }, { status: 404 })
    }
    if (inventory.approvalStatus !== "pending") {
      return NextResponse.json({ error: "This stock purchase is not pending approval" }, { status: 409 })
    }

    const updated = await prisma.inventory.updateMany({
      where: { id, type: "stock", approvalStatus: "pending" },
      data: {
        approvalStatus: "approved",
        approvedById: session.user.id,
        approvedAt: new Date(),
      },
    })
    if (updated.count !== 1) {
      return NextResponse.json({ error: "This stock purchase is no longer pending approval" }, { status: 409 })
    }
    return NextResponse.json({ id, approvalStatus: "approved" })
  } catch (error) {
    console.error("Unable to approve stock purchase", error)
    return NextResponse.json({ error: "Unable to approve stock purchase" }, { status: 500 })
  }
}
