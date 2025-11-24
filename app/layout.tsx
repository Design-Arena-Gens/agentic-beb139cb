export const metadata = {
  title: "Miniature Valley Chase - JAX & NINO",
  description:
    "Pixar-style miniature valley chase: JAX & NINO in a sunny morning scene.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

