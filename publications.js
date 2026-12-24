/* Your publication list. To add a paper, copy one { ... } block, paste it at the
   top of the list and change the values. The page updates its counts itself.

   type : "journal" or "conference"
   topic: "Sensors", "Optical forces", "Perovskites" (a new topic adds a new filter)
   doi  : leave it out if there is none; the title is then shown without a link
   presented: true  for a paper given at a conference but not in published proceedings  */

const ME = "Debjyoti Banik";

const PUBLICATIONS = [
  {
    title: "First-principles-informed device modeling and machine learning-guided sensitivity analysis of a lead-free Ba₃SbBr₃/CsGeCl₃ dual-absorber perovskite solar cell",
    authors: ["Jami Al Jubair", "K.M. Mehedi Hassan", "Debjyoti Banik", "Supreyo Chakravorty Pretom", "Md. Rafiqul Islam"],
    venue: "Next Materials", detail: "vol. 14, 103935", year: 2027,
    type: "journal", topic: "Perovskites", doi: "10.1016/j.nxmate.2026.103935"
  },
  {
    title: "Theoretical modeling and numerical performance analysis of a Cu/ZnO/graphene SPR sensor for formalin detection",
    authors: ["Debjyoti Banik", "Biswajit Dey", "Farzana Rikta", "Arnab Saha"],
    venue: "Next Research", detail: "vol. 13, 102509", year: 2026,
    type: "journal", topic: "Sensors", doi: "10.1016/j.nexres.2026.102509"
  },
  {
    title: "Design and Numerical Analysis of a Chemically Stable and Highly Sensitive Ag/Pd Bimetallic SPR Sensor with ZnO Overlayer for Pathogenic Escherichia Coli Detection",
    authors: ["Debjyoti Banik", "Md. Jahirul Islam", "Suvodip Kundu Arnob"],
    venue: "Plasmonics", detail: "vol. 21, no. 10, pp. 3877–3892", year: 2026,
    type: "journal", topic: "Sensors", doi: "10.1007/s11468-026-03453-6"
  },
  {
    title: "High-efficiency stable Ba₃PBr₃-based lead-free perovskite solar cells: Insights from DFT and SCAPS-1D modeling",
    authors: ["Rana Talukder", "Foyzul Karim", "Supreyo Chakravorty Pretom", "Debjyoti Banik", "K.M. Mehedi Hassan", "Md Habibur Rahman Aslam"],
    venue: "Results in Materials", detail: "vol. 31, 101000", year: 2026,
    type: "journal", topic: "Perovskites", doi: "10.1016/j.rinma.2026.101000"
  },
  {
    title: "Design and Optimization of Novel Heterostructure SPR Sensor for Wide-Range Refractive Index Sensing",
    authors: ["Debjyoti Banik", "Prottay Biswas", "Md. Bashir Uddin"],
    venue: "IEEE QPAIN 2026", detail: "pp. 1–5", year: 2026,
    type: "conference", topic: "Sensors", doi: "10.1109/QPAIN69676.2026.11546200"
  },
  {
    title: "Strain-engineered Modulation of the Electrical and Optical Properties of Ba₃PCl₃ Perovskite: A DFT-based Investigation",
    authors: ["Debjyoti Banik", "K.M. Mehedi Hassan", "Md. Jahirul Islam"],
    venue: "EICT 2025", detail: "pp. 1–6", year: 2025,
    type: "conference", topic: "Perovskites", doi: "10.1109/EICT68394.2025.11355522"
  },
  {
    title: "Wavelength-Controlled Far-Field Optical Binding for Substrate-Independent Clustering of Plasmonic Gold Nanospheres in Fluidic Environment",
    authors: ["Suvodip Kundu Arnob", "Abdullah Al Soykot", "Debjyoti Banik", "Prottay Biswas"],
    venue: "QPAIN 2025", detail: "pp. 1–6", year: 2025,
    type: "conference", topic: "Optical forces", doi: "10.1109/QPAIN66474.2025.11171907"
  },
  {
    title: "Highly Sensitive SPR Biosensor Based on Ag/Pd Bimetallic Films and Halide Perovskite for Uric Acid Detection",
    authors: ["Prottay Biswas", "Debjyoti Banik", "Suvodip Kundu Arnob", "Abdullah Al Soykot"],
    venue: "QPAIN 2025", detail: "pp. 1–5", year: 2025,
    type: "conference", topic: "Sensors", doi: "10.1109/QPAIN66474.2025.11172083"
  },
  {
    title: "One Dimensional Photonic Crystal Nanobeam Cavity for Refractive Index-based Bio-Sensing Applications",
    authors: ["Debjyoti Banik", "Md Abdur Rakib", "Md Jahirul Islam", "Md Rejvi Kaysir"],
    venue: "ICERIE 2025", detail: "SUST, Sylhet, Bangladesh", year: 2025,
    type: "conference", topic: "Sensors", presented: true
  }
];
