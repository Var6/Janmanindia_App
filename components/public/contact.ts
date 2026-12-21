/** The one place the public pages read Janman's contact details from.
 *  Email and offices were previously split between app/page.tsx and the
 *  dead components/ui/Footer.tsx. */
export const PUBLIC_CONTACT = {
  org: "Janman People's Foundation",
  email: "shashwat@janmanindia.org",
  phone: "+91-9953591267",
  website: "www.janmanindia.org",
  offices: [
    { city: "Patna",  address: "L-8, L.S Apartment, Road no 39, Anisabad, Patna" },
    { city: "Purnea", address: "Madhubani Road, Dollar House Chowk, Sipahi Tola, Purnea, Bihar - 854301" },
    { city: "Delhi",  address: "B493 Vasant Kunj Enclave, Vasant Kunj, New Delhi - 110070" },
  ],
} as const;
