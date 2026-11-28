import Header from '@/components/Header'
import Hero from '@/components/Hero'
import About from '@/components/About'
import WhenToSeek from '@/components/WhenToSeek'
import Diseases from '@/components/Diseases'
import Treatments from '@/components/Treatments'
import Testimonials from '@/components/Testimonials'
import CV from '@/components/CV'
import Contact from '@/components/Contact'
import Footer from '@/components/Footer'
import LatestArticles from '@/components/LatestArticles'

// Scheduled posts (future publishDate) go live without a redeploy: pages
// that list or render posts regenerate at most once an hour.
export const revalidate = 3600

export default function Home() {
  return (
    <main id="main-content" className="min-h-screen">
      <Header />
      <Hero />
      <About />
      <Diseases />
      <WhenToSeek />
      <Treatments />
      <LatestArticles />
      <Testimonials />
      <CV />
      <Contact />
      <Footer />
    </main>
  )
}
