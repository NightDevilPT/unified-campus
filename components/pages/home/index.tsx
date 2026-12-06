import { ScrollArea } from "@/components/ui/scroll-area";
import Contact from "./_components/contact";
import Features from "./_components/features";
import Footer from "./_components/footer";
import Header from "./_components/header";
import Hero from "./_components/hero";
import HowItWorks from "./_components/how-it-works";

const HomePage = () => (
  <ScrollArea className="h-dvh">
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Contact />
      </main>
      <Footer />
    </div>
  </ScrollArea>
);

export default HomePage;
