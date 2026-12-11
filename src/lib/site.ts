/** Showroom contact details used across the storefront. Fill in phone/WhatsApp before launch. */
export const SITE = {
  name: "MotoPro",
  domain: "motoprobd.com",
  address: "House 25, Road 09, Sector 15, Uttara, Dhaka 1230",
  hours: "Sat–Thu, 10:00 AM – 9:00 PM",
  phone: "", // e.g. "01XXXXXXXXX"
  whatsapp: "", // e.g. "8801XXXXXXXXX" (country code, no +)
};

export const tk = (n: number) => "TK " + Math.round(n).toLocaleString("en-IN");
