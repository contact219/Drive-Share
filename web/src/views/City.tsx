import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, ShieldCheck, Clock, BadgeCheck, Loader2, ChevronRight } from "lucide-react";
import { getCity, getCities } from "../lib/api";
import VehicleCard from "../components/VehicleCard";
import { money, titleCase } from "../lib/format";

export default function City() {
  const { slug = "" } = useParams();
  const { data: c, isLoading, error } = useQuery({ queryKey: ["city", slug], queryFn: () => getCity(slug), retry: false });
  const { data: others = [] } = useQuery({ queryKey: ["cities"], queryFn: getCities });

  useEffect(() => { if (c) document.title = `Car rental in ${c.city}, ${c.stateCode} from local hosts | Rush`; }, [c]);

  if (isLoading) return <div className="container-rush flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>;
  if (error || !c) {
    return (
      <div className="container-rush py-24 text-center">
        <h1 className="text-2xl font-extrabold">We're not in that city yet</h1>
        <p className="mt-2 text-slate-400">See the cities where you can rent with Rush today.</p>
        <Link to="/locations" className="btn-primary mt-6 inline-flex px-6 py-3">All locations</Link>
      </div>
    );
  }

  return (
    <div>
      <section className="border-b border-white/10 bg-ink-850">
        <div className="container-rush py-12 sm:py-16">
          <nav className="mb-4 flex items-center gap-1 text-xs text-slate-400" aria-label="Breadcrumb">
            <Link to="/locations" className="hover:text-white">Locations</Link><ChevronRight className="h-3 w-3" /><span>{c.city}</span>
          </nav>
          <h1 className="max-w-3xl text-3xl font-black tracking-tight sm:text-5xl">Car rental in {c.city}, {c.stateCode}</h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-300">
            {c.carCount > 0 ? `${c.carCount} car${c.carCount === 1 ? "" : "s"} from local hosts` : "Cars from local hosts"}
            {c.fromDaily ? `, from ${money(c.fromDaily)} a day` : ""}. Book by the hour or the day, pick up nearby, and drive.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm text-slate-300">
            <span className="chip"><BadgeCheck className="h-4 w-4 text-brand-cyan" /> Verified hosts</span>
            <span className="chip"><ShieldCheck className="h-4 w-4 text-brand-cyan" /> Protection plans</span>
            <span className="chip"><Clock className="h-4 w-4 text-brand-cyan" /> Free cancellation before pickup</span>
          </div>
        </div>
      </section>

      <section className="container-rush py-10">
        {c.types.length > 1 && (
          <div className="mb-6 flex flex-wrap gap-2">
            {c.types.map((t) => <Link key={t} to={`/cars?type=${t}`} className="chip hover:border-brand-cyan/40">{titleCase(t)}</Link>)}
          </div>
        )}
        {c.vehicles.length === 0 ? (
          <div className="panel py-16 text-center">
            <p className="font-semibold">No cars listed in {c.city} right now</p>
            <p className="mt-1 text-sm text-slate-400">Have a car here? Earn money when you're not driving it.</p>
            <Link to="/host" className="btn-primary mt-5 inline-flex px-6 py-2.5 text-sm">List your car</Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.vehicles.map((v) => <VehicleCard key={v.id} v={v} />)}
          </div>
        )}
      </section>

      <section className="container-rush pb-6">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { h: `How renting works in ${c.city}`, p: "Choose a car, pick your times and pay securely. Your host confirms, then you meet at the pickup spot, take a few check-in photos and drive off." },
            { h: "What it costs", p: "Short trips are billed by the hour; longer ones by the day, and you never pay more per day than the daily rate. Protection and a small service fee are shown before you pay." },
            { h: `Host your car in ${c.city}`, p: "List your car for free. You set the daily and hourly rates and approve each booking. Every trip starts and ends with photo check-ins." },
          ].map((b) => (
            <div key={b.h} className="panel p-5"><h2 className="font-bold">{b.h}</h2><p className="mt-2 text-sm text-slate-400">{b.p}</p></div>
          ))}
        </div>
      </section>

      {others.filter((o) => o.slug !== c.slug).length > 0 && (
        <section className="container-rush pb-4">
          <h2 className="mb-3 text-sm font-bold text-slate-300">Other cities</h2>
          <div className="flex flex-wrap gap-2">
            {others.filter((o) => o.slug !== c.slug).map((o) => <Link key={o.slug} to={`/cars/in/${o.slug}`} className="chip hover:border-brand-cyan/40"><MapPin className="h-3.5 w-3.5" /> {o.city}, {o.stateCode}</Link>)}
          </div>
        </section>
      )}
    </div>
  );
}

export function Locations() {
  const { data: cities = [], isLoading } = useQuery({ queryKey: ["cities"], queryFn: getCities });
  useEffect(() => { document.title = "Rush locations: cities where you can rent cars"; }, []);
  return (
    <div className="container-rush py-12">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Where you can rent with Rush</h1>
      <p className="mt-2 text-slate-400">Cars from local hosts, by the hour or the day.</p>
      {isLoading ? <Loader2 className="mt-10 h-6 w-6 animate-spin text-slate-500" /> : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((c) => (
            <Link key={c.slug} to={`/cars/in/${c.slug}`} className="panel flex items-center justify-between p-5 transition hover:border-brand-cyan/40">
              <div>
                <div className="flex items-center gap-2 font-bold"><MapPin className="h-4 w-4 text-brand-cyan" /> {c.city}, {c.stateCode}</div>
                <div className="mt-1 text-sm text-slate-400">{c.carCount} car{c.carCount === 1 ? "" : "s"}{c.fromDaily ? ` · from ${money(c.fromDaily)}/day` : ""}</div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-500" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
