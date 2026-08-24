import doc1 from "@/assets/doctor-1.jpg";
import doc2 from "@/assets/doctor-2.jpg";
import doc3 from "@/assets/doctor-3.jpg";
import doc4 from "@/assets/doctor-4.jpg";

export type Service = {
  id: string;
  title: string;
  short: string;
  description: string;
  price: string;
  icon: string; // lucide icon name
  tint: "teal" | "mint" | "sky" | "soft";
  span?: "wide" | "tall" | "normal";
};

export const services: Service[] = [
  { id: "cleaning", title: "Teeth Cleaning", short: "Gentle hygiene visits", description: "Professional scaling and polishing to keep your smile fresh and healthy.", price: "Rs 60 – Rs 120", icon: "Sparkles", tint: "teal", span: "wide" },
  { id: "whitening", title: "Teeth Whitening", short: "Brighten your smile", description: "Safe, in-clinic whitening that reveals a naturally brighter smile in one session.", price: "Rs 180 – Rs 350", icon: "Sun", tint: "mint" },
  { id: "implants", title: "Dental Implants", short: "Permanent tooth replacement", description: "Titanium implants restore function and confidence with natural-looking results.", price: "Rs 1,200+", icon: "Anchor", tint: "sky", span: "tall" },
  { id: "orthodontics", title: "Orthodontics", short: "Clear aligners & braces", description: "Modern aligners and braces for straighter teeth at any age.", price: "Rs 2,500+", icon: "AlignJustify", tint: "teal" },
  { id: "root-canal", title: "Root Canal", short: "Pain-free endodontics", description: "Save your natural tooth with our gentle, modern endodontic care.", price: "Rs 400 – Rs 900", icon: "Activity", tint: "soft" },
  { id: "emergency", title: "Emergency Care", short: "Same-day appointments", description: "Fast, compassionate care when unexpected dental pain strikes.", price: "From Rs 80", icon: "LifeBuoy", tint: "mint", span: "wide" },
  { id: "pediatric", title: "Pediatric Dentistry", short: "Care for little smiles", description: "A warm, child-friendly approach that makes visits fun and stress-free.", price: "From Rs 50", icon: "Baby", tint: "sky" },
  { id: "cosmetic", title: "Cosmetic Veneers", short: "Smile makeovers", description: "Custom veneers designed to enhance your smile beautifully and naturally.", price: "Rs 800 – Rs 1,500", icon: "Gem", tint: "teal" },
];

export type Doctor = {
  id: string;
  name: string;
  specialization: "General" | "Orthodontics" | "Surgery" | "Pediatric";
  years: number;
  bio: string;
  photo: string;
};

export const doctors: Doctor[] = [
  { id: "amelia-chen", name: "Dr. Amelia Chen", specialization: "General", years: 12, bio: "Amelia leads our general dentistry team with a gentle, patient-first approach.", photo: doc1 },
  { id: "marcus-hale", name: "Dr. Marcus Hale", specialization: "Surgery", years: 15, bio: "Marcus specialises in implants and oral surgery, trusted for precise, painless results.", photo: doc2 },
  { id: "priya-shah", name: "Dr. Priya Shah", specialization: "Orthodontics", years: 10, bio: "Priya guides patients through modern aligner and braces treatments with warmth and clarity.", photo: doc3 },
  { id: "liam-oconnor", name: "Dr. Liam O'Connor", specialization: "Pediatric", years: 8, bio: "Liam makes every child feel at home — turning first visits into happy memories.", photo: doc4 },
];

export const clinic = {
  name: "Verdant Dental",
  tagline: "Your Smile, Our Priority",
  phone: "+1 (555) 018-2210",
  whatsapp: "+15550182210",
  email: "hello@verdantdental.com",
  address: "218 Willow Grove Ave, Suite 4, Boston, MA 02116",
  hours: [
    { day: "Monday – Friday", time: "8:00 AM – 7:00 PM" },
    { day: "Saturday", time: "9:00 AM – 3:00 PM" },
    { day: "Sunday", time: "Closed (Emergency line open)" },
  ],
  emergency: "+1 (555) 018-9111",
};

export const timeSlots = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
];
