import {AiOutlineSearch, AiOutlineHome, AiOutlineShop, AiOutlineMan, AiOutlineContacts, AiOutlineWoman, AiOutlineProfile, AiOutlineInfoCircle} from "react-icons/ai"
import { BiPhoneCall, BiSolidContact, BiPhone,} from "react-icons/bi"
import { CiShoppingCart, } from "react-icons/ci"
import { IoMdHelp } from "react-icons/io";
import { VscAccount } from "react-icons/vsc";
import { MessageCircle, ShoppingBasket } from "lucide-react";
import { enableSupermarket } from "./env";

const links = [
    {
      name: <AiOutlineHome />,
      title: "Home",
      path: "/",
    },
    {
      name: <AiOutlineShop />,
      title: "Pharmacy",
      path: "/store",
    },
    ...(enableSupermarket ? [{
      name: <ShoppingBasket className="h-5 w-5" />,
      title: "Supermarket",
      path: "/supermarket",
    }] : []),
    {
      name: <MessageCircle className="h-5 w-5" />,
      title: "Pharmacist",
      path: "/pharmacist",
    },
    {
      name: <AiOutlineInfoCircle />,
      title: "About",
      path: "/about",
    },
    {
      name: <BiPhone />,
      title: "Contact",
      path: "/contact",
    },
    {
      name: <AiOutlineProfile />,
      title: "Blog",
      path: "/blog",
    },
    {
      name: <VscAccount />,
      title: "Account",
      path: "/account",
    },
  ]

export default { Links: links }