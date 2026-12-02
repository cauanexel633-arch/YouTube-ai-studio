import type { Metadata } from "next"; import "./globals.css";
export const metadata:Metadata={title:"YouTube AI Studio",description:"Estúdio de animação 2D infantil com IA"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}
