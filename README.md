# Gentle Smiles Dental

Create a multi-page dental clinic website with a calm, trustworthy, and modern design. The style combines minimalism as the base with soft claymorphism accents on interactive elements, and bento-grid layouts for services. The site must include a full appointment booking system.

BRAND IDENTITY:

- Primary color: Soft teal/blue (#2DD4BF and #38BDF8) — use as the dominant accent throughout

- Secondary: Mint green (#6EE7B7) for freshness accents and success states

- Background: Off-white / very light gray (#FAFAFA), with occasional very light mint-tinted sections (#F0FDFA)

- Text: Dark slate (#1E293B) for headings, muted gray (#64748B) for body

- Avoid: red as a primary color, harsh pure black, high-contrast aggressive colors

- Typography: Clean modern sans-serif (Inter, Poppins, or similar), generous line-height for readability, calm and friendly tone

- Overall mood: calm, clean, hygienic, approachable — NOT clinical/cold, NOT playful/childish

DESIGN LANGUAGE:

- Base layout: minimalism — large whitespace, soft drop shadows (never harsh), rounded corners (16-24px) everywhere

- Interactive elements (buttons, icons, cards you click): claymorphism style — soft, puffy, 3D rounded shapes with subtle inner/outer shadows in the teal/mint palette, giving a friendly "pillow-like" touch feel

- Services sections: bento grid layout — asymmetric grid of cards (mix of 1x1 and 2x1 sizes) for treatments

- Smooth scroll-reveal animations (fade-up) as sections enter viewport

- Buttons and cards should have a gentle hover lift + soft shadow increase

- No sharp edges anywhere — every element should feel soft and rounded

PAGES TO BUILD:

1. HOME PAGE

   - Navbar: logo left, nav links (Home, About, Services, Doctors, Gallery, Contact), "Book Appointment" CTA button (claymorphism style, teal) on right, sticky

   - Hero section: warm headline (e.g. "Your Smile, Our Priority"), subheadline building trust, two CTAs ("Book Appointment" primary + "Our Services" secondary outline), right side shows a friendly illustration or photo of a smiling patient/dentist in a soft rounded image frame

   - Trust bar: small row of stats/badges (e.g. "10+ Years Experience", "5000+ Happy Patients", "Certified Specialists") in small clay-style pill cards

   - Bento grid services preview: 5-6 cards (Teeth Cleaning, Implants, Whitening, Orthodontics, Root Canal, Emergency Care) each with icon, short description, "Learn more" link

   - Why Choose Us section: 3-4 claymorphism icon cards (Modern Equipment, Painless Treatment, Experienced Doctors, Flexible Hours)

   - Testimonials: bento-style cards with patient photo, quote, star rating

   - CTA banner: full-width soft teal gradient background inviting booking

   - Footer: clinic info, quick links, contact details, social icons, newsletter signup

2. ABOUT PAGE

   - Clinic story/mission section with photo and text side by side

   - Timeline or milestones section (founding year, expansions, awards) in a clean horizontal or bento layout

   - Values section: 3-4 clay-style cards (Patient Care, Hygiene Standards, Innovation, Community)

   - Facility photos gallery in a bento grid

3. DOCTORS / TEAM PAGE

   - Grid of doctor profile cards (photo, name, specialization, years of experience, short bio)

   - Each card: rounded claymorphism style, hover reveals "Book with [Doctor Name]" button

   - Optional filter by specialization (General, Orthodontics, Surgery, Pediatric)

4. SERVICES PAGE

   - Full bento grid of all treatments offered, each expandable or linking to a detail section

   - Each service block: icon, title, short description, price range (optional), "Book This Service" button

   - FAQ accordion section at the bottom addressing common patient concerns (pain, cost, insurance)

5. GALLERY PAGE

   - Before/after treatment photos in a masonry or bento grid

   - Clinic interior photos in a soft-rounded image grid

   - Lightbox popup on click to view larger

6. APPOINTMENT BOOKING PAGE (core functionality)

   - Multi-step booking form with a clean progress indicator at top (Step 1 of 4, etc.)

   - Step 1: Select Service (visual card selection from bento grid of services)

   - Step 2: Select Doctor (card selection with doctor photos, or "No preference" option)

   - Step 3: Select Date & Time (calendar picker with available slots shown as clay-style pill buttons, unavailable slots grayed out)

   - Step 4: Patient Details form (name, phone, email, reason for visit, new/returning patient toggle)

   - Confirmation screen: summary card with all selected details, "Confirm Booking" button, and a success state with a friendly checkmark animation

   - Sidebar or bottom section: clinic contact info and emergency contact as fallback

   - Form inputs should have soft rounded borders, teal focus states, clear validation messages in a friendly (non-alarming) tone

7. CONTACT PAGE

   - Contact form (name, email, message) in a clean card

   - Embedded map showing clinic location (styled map container with rounded corners)

   - Clinic hours displayed as a clean table or list

   - Multiple contact methods (phone, email, WhatsApp) as clickable clay-style icon buttons

GLOBAL COMPONENTS:

- Sticky "Book Appointment" floating button on mobile (bottom-fixed, clay-style, teal)

- Consistent header/footer across all pages

- Loading states and micro-interactions should feel gentle and reassuring (soft transitions, no jarring animations)

- Fully responsive — bento grids stack to single column on mobile, booking flow becomes a clean vertical stepper on small screens

FUNCTIONALITY NOTES:

- Booking form should validate required fields before allowing progression to next step

- Show a visual calendar for date selection with only future dates selectable

- Time slots should be displayed as a grid of selectable pill buttons, clearly showing available vs booked slots

- On successful booking, show a confirmation summary and (if possible) a simple stored record so bookings can be reviewed later

TONE: Warm, reassuring, professional. This site should make anxious dental patients feel calm and confident about booking an appointment. Avoid anything sterile/scary (no aggressive reds, no harsh clinical white-only palettes, no overly corporate stiffness).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/33924c8a-ce38-43c1-9f4f-944c23e128f5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
