/** Bangladesh's 64 districts grouped by division. */
const DIVISIONS: Record<string, string[]> = {
  Dhaka: ["Dhaka", "Gazipur", "Narayanganj", "Narsingdi", "Manikganj", "Munshiganj", "Tangail", "Kishoreganj", "Faridpur", "Gopalganj", "Madaripur", "Rajbari", "Shariatpur"],
  Chattogram: ["Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Noakhali", "Lakshmipur", "Chandpur", "Brahmanbaria", "Rangamati", "Khagrachhari", "Bandarban"],
  Rajshahi: ["Rajshahi", "Bogura", "Pabna", "Sirajganj", "Natore", "Naogaon", "Chapai Nawabganj", "Joypurhat"],
  Khulna: ["Khulna", "Jashore", "Satkhira", "Bagerhat", "Kushtia", "Jhenaidah", "Magura", "Narail", "Chuadanga", "Meherpur"],
  Barishal: ["Barishal", "Patuakhali", "Bhola", "Pirojpur", "Barguna", "Jhalokati"],
  Sylhet: ["Sylhet", "Moulvibazar", "Habiganj", "Sunamganj"],
  Rangpur: ["Rangpur", "Dinajpur", "Kurigram", "Gaibandha", "Nilphamari", "Lalmonirhat", "Thakurgaon", "Panchagarh"],
  Mymensingh: ["Mymensingh", "Jamalpur", "Netrokona", "Sherpur"],
};

/** Dhaka first, then the rest A–Z. */
export const DISTRICTS: string[] = Object.values(DIVISIONS).flat()
  .sort((a, b) => (a === "Dhaka" ? -1 : b === "Dhaka" ? 1 : a.localeCompare(b)));

/** Only Dhaka district gets the "Inside Dhaka" rate, so the charge always follows the address. */
export const areaForDistrict = (district: string) => (district === "Dhaka" ? "INSIDE_DHAKA" : "OUTSIDE_DHAKA") as "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
