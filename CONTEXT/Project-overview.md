# HMC (hospitel managment system)

## overview

HMC is a hospital management system that is used to manage the the doctor side and patient side and receptionist and pharmacy side. It is a web-based system.patien have its own user interface , doctor have its own user interface, receptionist have its own user interface, pharmacy have its own user interface. and we will seperate the roll via login and login user details will be store in database in user table.





## goals
1. first we authenticate the user and check the roll of the user 
2. provide the access and interface to the user according to the roll and there tasks.
3. first patient interface : provide the near by hospitels like zomato and swiggy did with the resturant app.and user can book the appointment for the doctor or for the bed in hospital.
4. second doctor interface : provide the interface to the doctor to manage there appointment and there patients and there medical reports.doctore csn see all the past data of the patient and doctore can upload the prescription.and the medicine that are suggested by the doctor will be sent to the pharmacy interface.
5. third receptionist interface : provide the interface to the receptionist to manage the appointment and the patients.receptionist can see all the past data of the patient and receptionist can upload the prescription.
6. forth pharmacy interface : pharmacy can see the medicine list that is sent by the doctore and pharmacy can dispense the medicine to the patient.

## core user flow

# for all user
1. login or register
2. after login in, show the role based dashboard

# patient flow
1. login or register
2. user can search for the hospital
3. user can book the appointment for the doctor or for the bed in hospital
4. user can see the appointment history
5. user can see the medical reports
6. user can see the prescription

# doctor flow
1. login or register
2. doctor can see the appointment
3. doctor can see the patient data
4. doctor can upload the prescription
5. doctor can see the medicine list

# receptionist flow
1. login or register
2. receptionist can see the appointment and do accepting and rejecting and cancel the appointment and update the appointment status. this changes will reflect in doctor side as well as patient side.
3. receptionist can see the patient data
4. receptionist can upload the prescription

# pharmacy flow
1. login or register
2. pharmacy can see the medicine list
3. pharmacy can dispense the medicine to the patient

## feature

# authintication 
1. complete authintication flow (login, register, forgot password, reset password)
2. social login (google, github, facebook)
3. role based dashboard 
4. note all we have do this from scracth. a full autentication system.

# hospital search system 
1. when hospitals connect with HMC, they enter their full address (street, area, city, state, postal code), which is geocoded to latitude and longitude using OpenStreetMap Nominatim (with manual coordinate fallback) and marked as connected (`isConnected = true`).
2. patients can search by typing their area/city/pincode or clicking "Use My Location" (browser geolocation).
3. the system resolves the patient's area to coordinates and runs a bounding-box + Haversine distance filter to show all connected hospitals within a **30 km** range of the user's area, sorted nearest-first with exact distance and hospital details.
4. if no connected hospitals are found within 30 km, or if the user chooses to expand their search, an optional "Search beyond 30 km" toggle allows viewing connected hospitals farther away.

# hospital connection & staff onboarding
1. a dedicated Hospital Connect flow allows hospitals to register and connect to the platform with their full address, contact details, specialties, and bed inventory.
2. connected hospitals generate and manage role-scoped invite codes for `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` staff accounts.
3. `PATIENT` accounts register publicly without an invite code; `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` accounts require a valid hospital invite code during registration so every staff member is strictly bound to their hospital and role.

# appointment system
1. user can book the appointment for the doctor or for the bed in hospital. 
2. the appointment will reflact in the receptionist side dashboard. 
3. the receptionist can accept or reject the appointment.
4. user can see the number of there own apointment.
5. user can see the bed details from hosptel details.bed has its own price and type.

# payment gateway
1. user can pay for the appointment. and payment will only be accepted when the appointment is accepted by the receptionist.
2. after payment the receptionist will confirm the payment and update the status of the appointment to confirmed.
3. after the appointment is confirmed the user can see the appointment in the confirmed appointments list.

# ai besed medical assistant 
1. user can talk to the ai. 
2. ai will provide the medical assistance to the user.

## scop
# in the scope
1. complete ui for all the user.
2. complete database for all the user.
3. complete backend for all the user.
4. complete frontend for all the user.
5. work flow of the each role
6. connecion betwen the roles.

# out the scope
1. payment gateway and the subscription. 
2. live tracking of the ambulance and patient location. 
3. ai based medical assistance


