"use client";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
  day,
  nextDay,
  money,
  statuses,
  localDateTime,
  type Actor,
  type Booking,
  type Car,
  type Client,
  type Page,
} from "@/shared/api";
import { form } from "@/shared/lib/form";
import { err } from "@/shared/lib/errors";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import { SearchSelect } from "@/shared/ui/SearchSelect";
import { VehicleFiltersPanel } from "@/features/fleet/components/VehicleFilters";
import { emptyVehicleFilters, type VehicleFilterState } from "@/features/fleet/types";
import { listAvailableCars } from "@/features/fleet/api";
import { createBooking, updateBooking } from "@/features/bookings/api";
import {
  emptyReservationClient,
  type BookingView,
  type CompanyLookup,
  type ReservationClientForm,
} from "@/features/bookings/types";
import { saveClient, companyLookup } from "@/features/clients/api";
import { BookingOrigin } from "@/features/dashboard/components/BookingOrigin";

type Props = {
  /** When false the panel renders nothing but keeps its state and data loading alive. */
  active: boolean;
  can: (permission: string) => boolean;
  bookings: Booking[];
  users: Actor[];
  clientResult: Page<Client>;
  clientQuery: string;
  busy: boolean;
  reload: number;
  run: (
    action: () => Promise<unknown>,
    message: string,
    after?: () => void,
  ) => Promise<void>;
  refresh: () => void;
  setNotice: (message: string) => void;
  setClientResult: Dispatch<SetStateAction<Page<Client>>>;
  setClientTotal: Dispatch<SetStateAction<number>>;
  setClientQuery: (query: string) => void;
  setClientPage: (page: number) => void;
};

export function BookingsPanel({
  active,
  can,
  bookings,
  users,
  clientResult,
  clientQuery,
  busy,
  reload,
  run,
  refresh,
  setNotice,
  setClientResult,
  setClientTotal,
  setClientQuery,
  setClientPage,
}: Props) {
  const [clientChoice, setClientChoice] = useState(""),
    [clientModal, setClientModal] = useState(false),
    [clientSaving, setClientSaving] = useState(false),
    [clientModalError, setClientModalError] = useState(""),
    [companyLookupBusy, setCompanyLookupBusy] = useState(false),
    [companyLookupNotice, setCompanyLookupNotice] = useState(""),
    [newClient, setNewClient] = useState<ReservationClientForm>(emptyReservationClient),
    [bookingView, setBookingView] = useState<BookingView>("reservations"),
    [bookingSearch, setBookingSearch] = useState(""),
    [bookingFrom, setBookingFrom] = useState(""),
    [bookingTo, setBookingTo] = useState(""),
    [newBookingOpen, setNewBookingOpen] = useState(false),
    [pickupModal, setPickupModal] = useState<Booking | null>(null),
    [returnModal, setReturnModal] = useState<Booking | null>(null),
    [pickupKm, setPickupKm] = useState(""),
    [pickupFuel, setPickupFuel] = useState("100"),
    [pickupNotes, setPickupNotes] = useState(""),
    [returnKm, setReturnKm] = useState(""),
    [returnFuel, setReturnFuel] = useState("100"),
    [returnNotes, setReturnNotes] = useState(""),
    [availableResult, setAvailableResult] = useState<Page<Car>>({ items: [], total: 0, page: 1, pageSize: 10, pages: 1 }),
    [vehicleQuery, setVehicleQuery] = useState(""),
    [vehiclePage, setVehiclePage] = useState(1),
    [availabilityFilters, setAvailabilityFilters] = useState<VehicleFilterState>({ ...emptyVehicleFilters }),
    [from, setFrom] = useState(day()),
    [to, setTo] = useState(nextDay(day())),
    [pickupTime, setPickupTime] = useState("09:00"),
    [returnTime, setReturnTime] = useState("09:00"),
    [chosen, choose] = useState(0),
    [loaded, setLoaded] = useState("");
  const clients = clientResult.items, avail = availableResult.items;
  const hasAvailabilityFilters = Object.values(availabilityFilters).some(Boolean);
  const range = from + "/" + to + "/" + reload;
  useEffect(() => {
    let live = true;
    choose(0);
    if (can("bookings.create") && from && to > from && from >= day())
      listAvailableCars(from, to, vehicleQuery, availabilityFilters, vehiclePage)
        .then((c) => {
          if (live) {
            setAvailableResult(c);
            setLoaded(range);
          }
        })
        .catch((e) => {
          if (live) setNotice(err(e));
        });
    return () => {
      live = false;
    };
  }, [from, to, range, vehicleQuery, vehiclePage, availabilityFilters]);
  async function addReservationClient(){
    if(clientSaving)return;
    setClientSaving(true);
    setClientModalError("");
    try{
      const saved=await saveClient(undefined,{
        kind:newClient.kind,
        surname:newClient.surname.trim(),
        givenName:newClient.givenName.trim(),
        company:newClient.company.trim(),
        phone:newClient.phone.trim(),
        identifier:newClient.identifier.trim(),
        county:newClient.county.trim(),
        city:newClient.city.trim(),
        street:newClient.street.trim(),
      });
      const added:Client={
        id:saved.id,
        kind:newClient.kind,
        name:newClient.kind==="company"?newClient.company.trim():`${newClient.surname.trim()} ${newClient.givenName.trim()}`,
        email:null,
        phone:newClient.phone.trim(),
      };
      setClientResult(current=>({...current,items:[added,...current.items.filter(client=>client.id!==saved.id)],total:current.total+1}));
      setClientTotal(total=>total+1);
      setClientChoice(String(saved.id));
      setClientQuery("");
      setClientPage(1);
      setClientModal(false);
      setNewClient(emptyReservationClient());
      setNotice("Clientul a fost adăugat și preselectat.");
      refresh();
    }catch(error){
      setClientModalError(err(error));
    }finally{
      setClientSaving(false);
    }
  }
  async function findCompanyAtAnaf(){
    if(companyLookupBusy)return;
    setCompanyLookupBusy(true);
    setCompanyLookupNotice("");
    setClientModalError("");
    try{
      const company:CompanyLookup=await companyLookup(newClient.identifier);
      setNewClient(current=>({...current,identifier:company.cui,company:company.companyName||current.company,
        phone:company.phone||current.phone,county:company.county||current.county,city:company.city||current.city,street:company.street||current.street}));
      setCompanyLookupNotice(`Date preluate de la ANAF${company.registrationStatus?` · ${company.registrationStatus}`:""}.`);
    }catch(error){
      setClientModalError(err(error));
    }finally{
      setCompanyLookupBusy(false);
    }
  }
  const selected = avail.find((c) => c.id === chosen);
  const matchesFilters=(b:Booking)=>{
    const needle=bookingSearch.trim().toLocaleLowerCase("ro");
    return (!needle||`${b.customer} ${b.make} ${b.model} ${b.plate}`.toLocaleLowerCase("ro").includes(needle))&&
      (!bookingFrom||b.finish>=bookingFrom)&&(!bookingTo||b.start<=bookingTo);
  };
  const confirmedBookings=bookings.filter(b=>b.status==="confirmed").sort((a,b)=>`${a.start}${a.pickupTime||""}`.localeCompare(`${b.start}${b.pickupTime||""}`));
  const activeBookings=bookings.filter(b=>b.status==="active").sort((a,b)=>a.finish.localeCompare(b.finish));
  const finalizedBookings=bookings.filter(b=>b.status==="returned"||b.status==="cancelled");
  const visibleConfirmed=confirmedBookings.filter(matchesFilters);
  const visibleActive=activeBookings.filter(matchesFilters);
  const visibleFinalized=finalizedBookings.filter(matchesFilters);
  const renderBooking=(b:Booking)=>(
    <article key={b.id} className={(b.status==="confirmed"&&b.start===day())||(b.status==="active"&&b.finish===day())?"today-operation":""}>
      <div>
        <small>#{b.id} · {b.plate}</small>
        <h3>{b.make} {b.model}</h3>
        <p>{b.start} — {b.finish} · {b.customer}</p>
        {can("bookings.manage") && <BookingOrigin booking={b} users={users}/>}
      </div>
      <div>
        <strong>{money(b.amount)}</strong>
        <p>{statuses[b.status]}</p>
        <div className="actions">
          {b.status==="confirmed" && (
            <button disabled={busy} className="secondary" onClick={()=>run(()=>updateBooking(b.id,{status:"cancelled"}),"Rezervarea a fost anulată.")}>Anulează</button>
          )}
          {b.status==="confirmed" && can("bookings.manage") && (
            <button disabled={b.start>day()||day()>=b.finish} onClick={()=>{setPickupModal(b);setPickupKm("");setPickupFuel("100");setPickupNotes("")}}>{b.start>day()?"Predare programată":"Predă acum"}</button>
          )}
          {b.status==="active" && can("bookings.manage") && (
            <button onClick={()=>{setReturnModal(b);setReturnKm(b.pickupKm?String(b.pickupKm):"");setReturnFuel(b.pickupFuel!=null?String(b.pickupFuel):"100");setReturnNotes("")}}>Returnează</button>
          )}
        </div>
        <AuditLogPanel compact entityType="booking" entityId={b.id} title="Istoric" />
      </div>
    </article>
  );
  const bookingFiltersUi=(
    <div className="booking-filters">
      <label>Caută<input type="search" value={bookingSearch} onChange={event=>setBookingSearch(event.target.value)} placeholder="Client, vehicul sau număr"/></label>
      <label>De la<input type="date" value={bookingFrom} onChange={event=>setBookingFrom(event.target.value)}/></label>
      <label>Până la<input type="date" value={bookingTo} onChange={event=>setBookingTo(event.target.value)}/></label>
    </div>
  );
  if (!active) return null;
  return (
            <>
              <nav className="booking-tabs" aria-label="Operațiuni rezervări">
                <button className={bookingView==="reservations"?"active":""} onClick={()=>setBookingView("reservations")}>Rezervări <b>{confirmedBookings.length}</b></button>
                <button className={bookingView==="active"?"active":""} onClick={()=>setBookingView("active")}>Active <b>{activeBookings.length}</b></button>
                <button className={bookingView==="finalized"?"active":""} onClick={()=>setBookingView("finalized")}>Finalizate <b>{finalizedBookings.length}</b></button>
              </nav>
              {bookingView==="reservations"&&<>
              <section className="panel module-toolbar"><div><h2>Rezervări</h2><p>Administrează programările și disponibilitatea flotei.</p></div>
                <button onClick={()=>setNewBookingOpen(open=>!open)}>{newBookingOpen?"Închide formularul":"+ Rezervare nouă"}</button></section>
              {newBookingOpen&&<section className="panel">
                <h2>Rezervare nouă</h2>
                <div className="grid">
                  <label>
                    Data preluării
                    <input
                      type="date"
                      min={day()}
                      value={from}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFrom(v);
                        if (v && to <= v) setTo(nextDay(v));
                      }}
                    />
                  </label>
                  <label>
                    Data returnării
                    <input
                      type="date"
                      min={from ? nextDay(from) : day()}
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </label>
                  <label>Ora preluării<input type="time" value={pickupTime} onChange={event=>setPickupTime(event.target.value)} required/></label>
                  <label>Ora returnării<input type="time" value={returnTime} onChange={event=>setReturnTime(event.target.value)} required/></label>
                </div>
                <VehicleFiltersPanel value={availabilityFilters} onChange={value=>{setAvailabilityFilters(value);setVehiclePage(1)}}/>
                {loaded === range ? (
                  <>
                    {avail.length || vehicleQuery || hasAvailabilityFilters ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run(
                            () =>
                              createBooking({
                                from,
                                to,
                                pickupTime,
                                returnTime,
                                vehicle: chosen,
                                customer: clientChoice==="new"?newClient:undefined,
                                clientId: clientChoice === "new" ? undefined : clientChoice,
                              }),
                            "Rezervarea a fost confirmată.",
                            ()=>{setClientChoice("");setClientQuery("");setNewBookingOpen(false);setNewClient(emptyReservationClient())},
                          );
                        }}
                      >
                        <div className="grid">
                          <SearchSelect label={`Mașini disponibile (${availableResult.total})`} placeholder="Selectează mașina"
                            searchPlaceholder="Marcă, model sau număr" value={chosen?String(chosen):""} query={vehicleQuery}
                            options={avail.map(c=>({value:String(c.id),label:`${c.make} ${c.model} · ${c.plate} · ${money(c.rate)}/zi`}))}
                            total={availableResult.total} page={availableResult.page} pages={availableResult.pages}
                            onChange={value=>choose(Number(value))} onQuery={value=>{setVehicleQuery(value);setVehiclePage(1)}} onPage={setVehiclePage}/>
                          {can("clients.view") && (
                            <>
                              <SearchSelect label="Client" placeholder="Selectează clientul" searchPlaceholder="Nume, CNP/CUI, e-mail sau telefon"
                                value={clientChoice} query={clientQuery} options={clients.map(c=>({value:String(c.id),label:`${c.name} · ${c.email||c.phone||"#"+c.id}`}))}
                                total={clientResult.total} page={clientResult.page} pages={clientResult.pages} onChange={value=>{setClientChoice(value);if(value==="new"){setClientModalError("");setClientModal(true)}}}
                                onQuery={value=>{setClientQuery(value);setClientPage(1)}} onPage={setClientPage}
                                extra={can("clients.write")?{value:"new",label:"+ Client nou"}:undefined}/>
                              {clientChoice==="new"&&<button type="button" className="secondary edit-new-client" onClick={()=>setClientModal(true)}>Editează datele clientului</button>}
                              {clientModal&&<div className="modal-backdrop" role="presentation">
                                <section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="new-client-title">
                                  <div className="modal-title"><div><small>Rezervare nouă</small><h2 id="new-client-title">Date client nou</h2></div>
                                    <button type="button" className="modal-close" aria-label="Închide" onClick={()=>{setClientModal(false);setClientChoice("")}}>×</button></div>
                                  <p>Completează datele persoanei fizice sau juridice pentru această rezervare.</p>
                                  <div className="modal-grid">
                                    <label>Tip client<select value={newClient.kind} onChange={event=>{setNewClient(current=>({...current,kind:event.target.value as ReservationClientForm["kind"],identifier:""}));setCompanyLookupNotice("");setClientModalError("")}}>
                                      <option value="individual">Persoană fizică</option><option value="company">Persoană juridică</option>
                                    </select></label>
                                    {(newClient.kind==="individual"?[["surname","Nume",120],["givenName","Prenume",120]]:[["company","Denumire firmă",254]]).map(([key,label,max])=><label key={key}>{label}
                                      <input value={newClient[key as keyof ReservationClientForm]} maxLength={Number(max)} required
                                        onChange={event=>setNewClient(current=>({...current,[key]:event.target.value}))}/></label>)}
                                    {[["phone","Număr de telefon",40],["identifier",newClient.kind==="individual"?"CNP":"CUI",newClient.kind==="individual"?13:12],["county","Județ",120],["city","Oraș",120],["street","Stradă și număr",254]].map(([key,label,max])=><label key={key}>{label}
                                      {key==="identifier"&&newClient.kind==="company"?<div className="cui-lookup-field"><input value={newClient.identifier} maxLength={Number(max)} required
                                        type="text" pattern="([Rr][Oo])?[0-9]{2,10}"
                                        onChange={event=>{setNewClient(current=>({...current,identifier:event.target.value}));setCompanyLookupNotice("");setClientModalError("")}}/>
                                        <button type="button" className="cui-lookup-button" title="Verifică și completează datele din ANAF" aria-label="Verifică și completează datele din ANAF"
                                          disabled={companyLookupBusy||!/^([Rr][Oo])?\d{2,10}$/.test(newClient.identifier)} onClick={()=>void findCompanyAtAnaf()}>{companyLookupBusy?"…":"✓"}</button></div>:<input value={newClient[key as keyof typeof newClient]} maxLength={Number(max)} required
                                        type={key==="phone"?"tel":"text"} inputMode={key==="identifier"&&newClient.kind==="individual"?"numeric":key==="phone"?"tel":undefined} pattern={key==="identifier"?(newClient.kind==="individual"?"[0-9]{13}":"([Rr][Oo])?[0-9]{2,10}"):key==="phone"?"\\+?[0-9 ()-]{7,20}":undefined}
                                        onChange={event=>setNewClient(current=>({...current,[key]:event.target.value}))}/>}</label>)}
                                  </div>
                                  {newClient.kind==="company"&&companyLookupNotice&&<small className="company-lookup-status" role="status">{companyLookupNotice}</small>}
                                  {clientModalError&&<p role="alert">{clientModalError}</p>}
                                  <div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setClientModal(false);setClientChoice("")}}>Renunță</button>
                                    <button type="button" disabled={clientSaving||(newClient.kind==="individual"?(!newClient.surname.trim()||!newClient.givenName.trim()||!/^\d{13}$/.test(newClient.identifier)):(!newClient.company.trim()||!/^([Rr][Oo])?\d{2,10}$/.test(newClient.identifier)))||!/^\+?[0-9 ()-]{7,20}$/.test(newClient.phone)||!newClient.county.trim()||!newClient.city.trim()||!newClient.street.trim()} onClick={()=>void addReservationClient()}>{clientSaving?"Se adaugă…":"Adaugă client"}</button></div>
                                </section>
                              </div>}
                            </>
                          )}
                        </div>
                        <div className="actions">
                          <button disabled={!selected || (can("clients.view")&&!clientChoice) || busy}>
                            Confirmă rezervarea
                          </button>
                          {selected && (
                            <strong>
                              Total{" "}
                              {money(
                                ((Date.parse(to) - Date.parse(from)) /
                                  86400000) *
                                  selected.rate,
                              )}
                            </strong>
                          )}
                        </div>
                      </form>
                    ) : (
                      <p>Nicio mașină disponibilă pentru acest interval.</p>
                    )}
                  </>
                ) : (
                  <p>
                    {to > from && from >= day()
                      ? "Se verifică disponibilitatea…"
                      : "Verifică intervalul ales."}
                  </p>
                )}
              </section>}
              <section className="panel">
                <div className="panel-title"><div>
                  <h2>{can("bookings.manage") ? "Rezervări confirmate" : "Rezervările mele"}</h2>
                  <p>Confirmate, dar neîncepute încă. Predarea se face din acest tab, când a sosit data.</p>
                </div></div>
                {bookingFiltersUi}
                {visibleConfirmed.length ? visibleConfirmed.map(renderBooking) : (
                  <p>Nu există rezervări confirmate pentru filtrele selectate.</p>
                )}
              </section>
              </>}
              {bookingView==="active"&&<section className="panel">
                <div className="panel-title"><div>
                  <h2>Contracte active</h2>
                  <p>Vehicule aflate în prezent la clienți. Returnarea se face din acest tab.</p>
                </div></div>
                {bookingFiltersUi}
                {visibleActive.length ? visibleActive.map(renderBooking) : (
                  <p>Nu există contracte active pentru filtrele selectate.</p>
                )}
              </section>}
              {bookingView==="finalized"&&<section className="panel">
                <div className="panel-title"><div>
                  <h2>Finalizate</h2>
                  <p>Rezervări returnate sau anulate — istoric complet.</p>
                </div></div>
                {bookingFiltersUi}
                {visibleFinalized.length ? visibleFinalized.map(renderBooking) : (
                  <p>Nu există rezervări finalizate pentru filtrele selectate.</p>
                )}
              </section>}
              {pickupModal&&<div className="modal-backdrop"><form className="client-modal operation-modal" onSubmit={event=>{event.preventDefault();const values=form(event);void run(
                ()=>updateBooking(pickupModal.id,{status:"active",pickupDetails:{km:values.km,fuel:values.fuel,effectiveAt:values.effectiveAt,notes:values.notes}}),
                "Predarea vehiculului a fost confirmată.",()=>setPickupModal(null))}}>
                <div className="modal-title"><div><small>Predare către client</small><h2>{pickupModal.make} {pickupModal.model} · {pickupModal.plate}</h2></div><button type="button" className="modal-close" onClick={()=>setPickupModal(null)}>×</button></div>
                <div className="operation-confirm"><div><small>Client</small><strong>{pickupModal.customer}</strong></div><div><small>Perioadă</small><strong>{pickupModal.start} {pickupModal.pickupTime} — {pickupModal.finish} {pickupModal.returnTime}</strong></div></div>
                <div className="modal-grid"><label>Kilometraj la predare<input name="km" type="number" min="0" max="5000000" required value={pickupKm} onChange={event=>setPickupKm(event.target.value)}/></label>
                  <label>Combustibil la predare (%)<input name="fuel" type="number" min="0" max="100" required value={pickupFuel} onChange={event=>setPickupFuel(event.target.value)}/></label>
                  <label>Data și ora efectivă<input name="effectiveAt" type="datetime-local" required defaultValue={localDateTime()}/></label>
                  <label>Observații despre vehicul<textarea name="notes" maxLength={1000} value={pickupNotes} onChange={event=>setPickupNotes(event.target.value)}/></label></div>
                <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setPickupModal(null)}>Renunță</button><button disabled={busy}>Confirmă predarea</button></div>
              </form></div>}
              {returnModal&&<div className="modal-backdrop"><form className="client-modal operation-modal" onSubmit={event=>{event.preventDefault();const values=form(event);void run(
                ()=>updateBooking(returnModal.id,{status:"returned",returnDetails:{km:values.km,fuel:values.fuel,effectiveAt:values.effectiveAt,notes:values.notes}}),
                "Returnarea vehiculului a fost înregistrată.",()=>setReturnModal(null))}}>
                <div className="modal-title"><div><small>Returnare de la client</small><h2>{returnModal.make} {returnModal.model} · {returnModal.plate}</h2></div><button type="button" className="modal-close" onClick={()=>setReturnModal(null)}>×</button></div>
                <div className="operation-confirm"><div><small>Client</small><strong>{returnModal.customer}</strong></div><div><small>Predare inițială</small><strong>{returnModal.pickupKm??"—"} km · {returnModal.pickupFuel??"—"}% combustibil</strong></div></div>
                <div className="modal-grid"><label>Kilometraj la returnare<input name="km" type="number" min={returnModal.pickupKm||0} max="5000000" required value={returnKm} onChange={event=>setReturnKm(event.target.value)}/><small>Diferență: {returnKm&&returnModal.pickupKm!=null?Math.max(0,Number(returnKm)-returnModal.pickupKm):0} km</small></label>
                  <label>Combustibil la returnare (%)<input name="fuel" type="number" min="0" max="100" required value={returnFuel} onChange={event=>setReturnFuel(event.target.value)}/><small>Diferență: {returnModal.pickupFuel!=null&&returnFuel?Number(returnFuel)-returnModal.pickupFuel:0}%</small></label>
                  <label>Data și ora efectivă<input name="effectiveAt" type="datetime-local" required defaultValue={localDateTime()}/></label>
                  <label>Observații și daune<textarea name="notes" maxLength={1000} value={returnNotes} onChange={event=>setReturnNotes(event.target.value)}/></label></div>
                <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setReturnModal(null)}>Renunță</button><button disabled={busy}>Confirmă returnarea</button></div>
              </form></div>}
            </>
  );
}
