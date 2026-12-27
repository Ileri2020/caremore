import { redirect } from "next/navigation";
import { usersession } from "@/session";
import ProductImageReview from "@/components/myComponents/subs/ProductImageReview";

export default async function ImageReviewPage() {
  const session = await usersession();
  if (session?.user?.role !== "admin") {
    redirect("/");
  }

  return <ProductImageReview />;
}
