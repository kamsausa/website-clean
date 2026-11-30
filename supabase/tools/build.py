import json, re
MD = """Alabama | University of Alabama at Birmingham Marnix E. Heersink School of Medicine | Birmingham
Alabama | Frederick P. Whiddon College of Medicine at the University of South Alabama | Mobile
Arizona | Arizona State University John Shufeldt School of Medicine and Medical Engineering | Phoenix
Arizona | University of Arizona College of Medicine - Phoenix | Phoenix
Arizona | University of Arizona College of Medicine - Tucson | Tucson
Arkansas | Alice L. Walton School of Medicine | Bentonville
Arkansas | University of Arkansas for Medical Sciences College of Medicine | Little Rock
California | California Northstate University College of Medicine | Elk Grove
California | California University of Science and Medicine - School of Medicine | Colton
California | Charles R. Drew University of Medicine and Science College of Medicine | Los Angeles
California | David Geffen School of Medicine at UCLA | Los Angeles
California | Kaiser Permanente Bernard J. Tyson School of Medicine | Pasadena
California | Keck School of Medicine of the University of Southern California | Los Angeles
California | Loma Linda University School of Medicine | Loma Linda
California | Stanford University School of Medicine | Palo Alto
California | University of California, Davis School of Medicine | Davis
California | University of California, Irvine School of Medicine | Irvine
California | University of California, Riverside School of Medicine | Riverside
California | University of California, San Diego School of Medicine | San Diego
California | University of California, San Francisco School of Medicine | San Francisco
Colorado | University of Colorado School of Medicine | Aurora
Connecticut | Frank H. Netter MD School of Medicine at Quinnipiac University | North Haven
Connecticut | University of Connecticut School of Medicine | Farmington
Connecticut | Yale School of Medicine | New Haven
District of Columbia | George Washington University School of Medicine and Health Sciences | Washington
District of Columbia | Georgetown University School of Medicine | Washington
District of Columbia | Howard University College of Medicine | Washington
Florida | Charles E. Schmidt College of Medicine at Florida Atlantic University | Boca Raton
Florida | Florida International University Herbert Wertheim College of Medicine | Miami
Florida | Florida State University College of Medicine | Tallahassee
Florida | Nova Southeastern University Dr. Kiran C. Patel College of Allopathic Medicine | Fort Lauderdale
Florida | University of Central Florida College of Medicine | Orlando
Florida | University of Florida College of Medicine | Gainesville
Florida | University of Miami Leonard M. Miller School of Medicine | Miami
Florida | USF Health Morsani College of Medicine | Tampa
Georgia | Emory University School of Medicine | Atlanta
Georgia | Medical College of Georgia at Augusta University | Augusta
Georgia | Mercer University School of Medicine | Macon
Georgia | Morehouse School of Medicine | Atlanta
Georgia | University of Georgia School of Medicine | Athens
Hawaii | John A. Burns School of Medicine University of Hawaii at Manoa | Honolulu
Illinois | Carle Illinois College of Medicine | Urbana-Champaign
Illinois | Chicago Medical School at Rosalind Franklin University of Medicine and Science | North Chicago
Illinois | Loyola University Chicago Stritch School of Medicine | Maywood
Illinois | Northwestern University Feinberg School of Medicine | Chicago
Illinois | Rush Medical College of Rush University Medical Center | Chicago
Illinois | Southern Illinois University School of Medicine | Springfield
Illinois | University of Chicago Pritzker School of Medicine | Chicago
Illinois | University of Illinois College of Medicine | Chicago
Indiana | Indiana University School of Medicine | Indianapolis
Iowa | University of Iowa Roy J. and Lucille A. Carver College of Medicine | Iowa City
Kansas | University of Kansas School of Medicine | Kansas City
Kentucky | University of Kentucky College of Medicine | Lexington
Kentucky | University of Louisville School of Medicine | Louisville
Louisiana | Louisiana State University School of Medicine in Shreveport | Shreveport
Louisiana | LSU Health Sciences Center School of Medicine in New Orleans | New Orleans
Louisiana | Tulane University School of Medicine | New Orleans
Louisiana | Xavier Ochsner College of Medicine | New Orleans
Maryland | Johns Hopkins University School of Medicine | Baltimore
Maryland | Uniformed Services University of the Health Sciences, F. Edward Hébert School of Medicine | Bethesda
Maryland | University of Maryland School of Medicine | Baltimore
Massachusetts | Boston University Aram V. Chobanian & Edward Avedisian School of Medicine | Boston
Massachusetts | Harvard Medical School | Boston
Massachusetts | Tufts University School of Medicine | Boston
Massachusetts | University of Massachusetts T.H. Chan School of Medicine | Worcester
Michigan | Covenant HealthCare College of Medicine at Central Michigan University | Mount Pleasant
Michigan | Michigan State University College of Human Medicine | East Lansing
Michigan | Oakland University William Beaumont School of Medicine | Rochester
Michigan | University of Michigan Medical School | Ann Arbor
Michigan | Wayne State University School of Medicine | Detroit
Michigan | Western Michigan University Homer Stryker M.D. School of Medicine | Kalamazoo
Minnesota | Mayo Clinic Alix School of Medicine | Rochester
Minnesota | University of Minnesota Medical School | Minneapolis
Mississippi | University of Mississippi School of Medicine | Jackson
Missouri | Saint Louis University School of Medicine | St. Louis
Missouri | University of Missouri-Columbia School of Medicine | Columbia
Missouri | University of Missouri-Kansas City School of Medicine | Kansas City
Missouri | Washington University in St. Louis School of Medicine | St. Louis
Nebraska | Creighton University School of Medicine | Omaha
Nebraska | University of Nebraska College of Medicine | Omaha
Nevada | Kirk Kerkorian School of Medicine at UNLV | Las Vegas
Nevada | Roseman University College of Medicine | Las Vegas
Nevada | University of Nevada, Reno School of Medicine | Reno
New Hampshire | Geisel School of Medicine at Dartmouth | Hanover
New Jersey | Cooper Medical School of Rowan University | Camden
New Jersey | Hackensack Meridian School of Medicine | Nutley
New Jersey | Rutgers New Jersey Medical School | Newark
New Jersey | Rutgers Robert Wood Johnson Medical School | Piscataway
New Mexico | University of New Mexico School of Medicine | Albuquerque
New York | Albany Medical College | Albany
New York | Albert Einstein College of Medicine | New York
New York | Columbia University Vagelos College of Physicians and Surgeons | New York
New York | CUNY School of Medicine | New York
New York | Donald and Barbara Zucker School of Medicine at Hofstra/Northwell | Hempstead
New York | Icahn School of Medicine at Mount Sinai | New York
New York | Jacobs School of Medicine and Biomedical Sciences at the University at Buffalo | Buffalo
New York | New York Medical College | Valhalla
New York | NYU Grossman School of Medicine | New York
New York | NYU Grossman Long Island School of Medicine | Mineola
New York | Renaissance School of Medicine at Stony Brook University | Stony Brook
New York | SUNY Upstate Medical University Norton College of Medicine | Syracuse
New York | SUNY Downstate Health Sciences University College of Medicine | Brooklyn
New York | University of Rochester School of Medicine and Dentistry | Rochester
New York | Weill Cornell Medicine | New York
North Carolina | Brody School of Medicine at East Carolina University | Greenville
North Carolina | Methodist University Cape Fear Valley Health School of Medicine | Fayetteville
North Carolina | Duke University School of Medicine | Durham
North Carolina | University of North Carolina School of Medicine | Chapel Hill
North Carolina | Wake Forest University School of Medicine | Winston-Salem
North Dakota | University of North Dakota School of Medicine and Health Sciences | Grand Forks
Ohio | Wright State University Boonshoft School of Medicine | Dayton
Ohio | Case Western Reserve University School of Medicine | Cleveland
Ohio | Northeast Ohio Medical University College of Medicine | Rootstown
Ohio | The Ohio State University College of Medicine | Columbus
Ohio | University of Cincinnati College of Medicine | Cincinnati
Ohio | University of Toledo College of Medicine and Life Sciences | Toledo
Oklahoma | University of Oklahoma College of Medicine | Oklahoma City
Oregon | Oregon Health & Science University School of Medicine | Portland
Pennsylvania | Drexel University College of Medicine | Philadelphia
Pennsylvania | Geisinger Commonwealth School of Medicine | Scranton
Pennsylvania | Lewis Katz School of Medicine at Temple University | Philadelphia
Pennsylvania | Penn State College of Medicine | Hershey
Pennsylvania | Perelman School of Medicine at the University of Pennsylvania | Philadelphia
Pennsylvania | Sidney Kimmel Medical College at Thomas Jefferson University | Philadelphia
Pennsylvania | University of Pittsburgh School of Medicine | Pittsburgh
Puerto Rico | Ponce Health Sciences University School of Medicine | Ponce
Puerto Rico | San Juan Bautista School of Medicine | San Juan
Puerto Rico | Universidad Central del Caribe School of Medicine | Bayamon
Puerto Rico | University of Puerto Rico School of Medicine | San Juan
Rhode Island | The Warren Alpert Medical School of Brown University | Providence
South Carolina | Medical University of South Carolina College of Medicine | Charleston
South Carolina | University of South Carolina School of Medicine Greenville | Greenville
South Carolina | USC Kay and C. Edward Floyd, M.D. School of Medicine | Columbia
South Dakota | University of South Dakota Sanford School of Medicine | Vermillion
Tennessee | East Tennessee State University James H. Quillen College of Medicine | Johnson City
Tennessee | Meharry Medical College School of Medicine | Nashville
Tennessee | Thomas F. Frist, Jr. College of Medicine at Belmont University | Nashville
Tennessee | University of Tennessee Health Science Center College of Medicine | Memphis
Tennessee | Vanderbilt University School of Medicine | Nashville
Texas | Anne Burnett Marion School of Medicine at Texas Christian University | Fort Worth
Texas | Baylor College of Medicine | Houston
Texas | Dell Medical School at the University of Texas at Austin | Austin
Texas | McGovern Medical School at UTHealth Houston | Houston
Texas | Texas Tech University Health Sciences Center El Paso Paul L. Foster School of Medicine | El Paso
Texas | Texas A&M University Naresh K. Vashisht College of Medicine | College Station
Texas | Texas Tech University Health Sciences Center School of Medicine | Lubbock
Texas | UT Health San Antonio Joe R. and Teresa Lozano Long School of Medicine | San Antonio
Texas | The University of Texas at Tyler School of Medicine | Tyler
Texas | University of Houston Tilman J. Fertitta Family College of Medicine | Houston
Texas | University of Texas Medical Branch John Sealy School of Medicine | Galveston
Texas | University of Texas Rio Grande Valley School of Medicine | Edinburg
Texas | UT Southwestern Medical School | Dallas
Utah | Brigham Young University School of Medicine | Provo
Utah | Spencer Fox Eccles School of Medicine at the University of Utah | Salt Lake City
Vermont | Larner College of Medicine at the University of Vermont | Burlington
Virginia | Eastern Virginia Medical School at Old Dominion University | Norfolk
Virginia | University of Virginia School of Medicine | Charlottesville
Virginia | Virginia Commonwealth University School of Medicine | Richmond
Virginia | Virginia Tech Carilion School of Medicine | Roanoke
Washington | University of Washington School of Medicine | Seattle
Washington | Washington State University Elson S. Floyd College of Medicine | Spokane
West Virginia | Marshall University Joan C. Edwards School of Medicine | Huntington
West Virginia | West Virginia University School of Medicine | Morgantown
Wisconsin | Medical College of Wisconsin | Milwaukee
Wisconsin | University of Wisconsin School of Medicine and Public Health | Madison"""
DO = """Alabama College of Osteopathic Medicine | ACOM | Dothan | AL
Arkansas College of Osteopathic Medicine | ARCOM | Fort Smith | AR
A.T. Still University Kirksville College of Osteopathic Medicine | ATSU-KCOM | Kirksville | MO
A.T. Still University School of Osteopathic Medicine in Arizona | ATSU-SOMA | Mesa | AZ
Burrell College of Osteopathic Medicine | BCOM | Las Cruces | NM
Burrell College of Osteopathic Medicine - Florida | BCOM-FL | Melbourne | FL
Baptist Health Sciences University College of Osteopathic Medicine | BUCOM | Memphis | TN
California Health Sciences University College of Osteopathic Medicine | CHSU-COM | Clovis | CA
Campbell University Jerry M. Wallace School of Osteopathic Medicine | CUSOM | Buies Creek | NC
D'Youville University College of Osteopathic Medicine | DYU-COM | Buffalo | NY
Des Moines University College of Osteopathic Medicine | DMU-COM | West Des Moines | IA
Duquesne University Nasuti College of Osteopathic Medicine | DUQ-NCOM | Pittsburgh | PA
Edward Via College of Osteopathic Medicine - Auburn | VCOM-Auburn | Auburn | AL
Edward Via College of Osteopathic Medicine - Carolinas | VCOM-Carolinas | Spartanburg | SC
Edward Via College of Osteopathic Medicine - Louisiana | VCOM-Louisiana | Monroe | LA
Edward Via College of Osteopathic Medicine - Virginia | VCOM-Virginia | Blacksburg | VA
Idaho College of Osteopathic Medicine | ICOM | Meridian | ID
Illinois College of Osteopathic Medicine | IllinoisCOM | Chicago | IL
Kansas College of Osteopathic Medicine | KansasCOM | Wichita | KS
Kansas City University College of Osteopathic Medicine - Kansas City | KCU-KC | Kansas City | MO
Kansas City University College of Osteopathic Medicine - Joplin | KCU-Joplin | Joplin | MO
Lake Erie College of Osteopathic Medicine - Erie | LECOM-Erie | Erie | PA
Lake Erie College of Osteopathic Medicine - Bradenton | LECOM-Bradenton | Bradenton | FL
Lake Erie College of Osteopathic Medicine - Elmira | LECOM-Elmira | Elmira | NY
Lake Erie College of Osteopathic Medicine - Seton Hill | LECOM-Seton Hill | Greensburg | PA
Lake Erie College of Osteopathic Medicine - Jacksonville | LECOM-Jacksonville | Jacksonville | FL
Liberty University College of Osteopathic Medicine | LUCOM | Lynchburg | VA
Lincoln Memorial University DeBusk College of Osteopathic Medicine | LMU-DCOM | Harrogate | TN
Lincoln Memorial University DeBusk College of Osteopathic Medicine - Knoxville | LMU-DCOM Knoxville | Knoxville | TN
Lincoln Memorial University DeBusk College of Osteopathic Medicine - Orange Park | LMU-DCOM Orange Park | Orange Park | FL
Marian University Tom and Julie Wood College of Osteopathic Medicine | MU-WCOM | Indianapolis | IN
Meritus School of Osteopathic Medicine | MSOM | Hagerstown | MD
Michigan State University College of Osteopathic Medicine | MSUCOM | East Lansing | MI
Midwestern University Arizona College of Osteopathic Medicine | AZCOM | Glendale | AZ
Midwestern University Chicago College of Osteopathic Medicine | CCOM | Downers Grove | IL
New York Institute of Technology College of Osteopathic Medicine | NYITCOM | Old Westbury | NY
New York Institute of Technology College of Osteopathic Medicine at Arkansas State | NYITCOM-Arkansas | Jonesboro | AR
Niazee College of Osteopathic Medicine | NCOM | Schaumburg | IL
Noorda College of Osteopathic Medicine | Noorda-COM | Provo | UT
Nova Southeastern University Dr. Kiran C. Patel College of Osteopathic Medicine | NSU-KPCOM | Fort Lauderdale | FL
Nova Southeastern University Dr. Kiran C. Patel College of Osteopathic Medicine - Clearwater | NSU-KPCOM Clearwater | Clearwater | FL
Ohio University Heritage College of Osteopathic Medicine | OU-HCOM | Athens | OH
Oklahoma State University College of Osteopathic Medicine | OSU-COM | Tulsa | OK
Oklahoma State University College of Osteopathic Medicine - Tahlequah | OSU-COM Tahlequah | Tahlequah | OK
Orlando College of Osteopathic Medicine | OCOM | Celebration | FL
Pacific Northwest University of Health Sciences College of Osteopathic Medicine | PNWU-COM | Yakima | WA
Philadelphia College of Osteopathic Medicine | PCOM | Philadelphia | PA
Philadelphia College of Osteopathic Medicine Georgia | PCOM Georgia | Suwanee | GA
Philadelphia College of Osteopathic Medicine South Georgia | PCOM South Georgia | Moultrie | GA
Rocky Vista University College of Osteopathic Medicine | RVUCOM | Parker | CO
Rocky Vista University Montana College of Osteopathic Medicine | RVU-MCOM | Billings | MT
Rocky Vista University College of Osteopathic Medicine - Southern Utah | RVUCOM-SU | Ivins | UT
Rowan-Virtua School of Osteopathic Medicine | Rowan-Virtua SOM | Stratford | NJ
Sam Houston State University College of Osteopathic Medicine | SHSU-COM | Conroe | TX
Touro College of Osteopathic Medicine - Great Falls | TouroCOM-Great Falls | Great Falls | MT
Touro College of Osteopathic Medicine - Harlem | TouroCOM-Harlem | New York | NY
Touro College of Osteopathic Medicine - Middletown | TouroCOM-Middletown | Middletown | NY
Touro University College of Osteopathic Medicine - California | TUCOM | Vallejo | CA
Touro University Nevada College of Osteopathic Medicine | TUNCOM | Henderson | NV
University of the Incarnate Word School of Osteopathic Medicine | UIWSOM | San Antonio | TX
University of New England College of Osteopathic Medicine | UNECOM | Biddeford | ME
Texas College of Osteopathic Medicine at UNT Health Science Center | TCOM | Fort Worth | TX
University of Northern Colorado College of Osteopathic Medicine | UNC-COM | Greeley | CO
University of Pikeville Kentucky College of Osteopathic Medicine | KYCOM | Pikeville | KY
The Valley College of Osteopathic Medicine | Valley COM | Phoenix | AZ
West Virginia School of Osteopathic Medicine | WVSOM | Lewisburg | WV
Western University of Health Sciences College of Osteopathic Medicine of the Pacific | COMP | Pomona | CA
Western University of Health Sciences College of Osteopathic Medicine of the Pacific - Northwest | COMP-Northwest | Lebanon | OR
William Carey University College of Osteopathic Medicine | WCUCOM | Hattiesburg | MS
Xavier University College of Osteopathic Medicine | XUCOM | Cincinnati | OH"""
ST = {'Alabama':'AL','Arizona':'AZ','Arkansas':'AR','California':'CA','Colorado':'CO','Connecticut':'CT','District of Columbia':'DC','Florida':'FL','Georgia':'GA','Hawaii':'HI','Illinois':'IL','Indiana':'IN','Iowa':'IA','Kansas':'KS','Kentucky':'KY','Louisiana':'LA','Maryland':'MD','Massachusetts':'MA','Michigan':'MI','Minnesota':'MN','Mississippi':'MS','Missouri':'MO','Nebraska':'NE','Nevada':'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM','New York':'NY','North Carolina':'NC','North Dakota':'ND','Ohio':'OH','Oklahoma':'OK','Oregon':'OR','Pennsylvania':'PA','Puerto Rico':'PR','Rhode Island':'RI','South Carolina':'SC','South Dakota':'SD','Tennessee':'TN','Texas':'TX','Utah':'UT','Vermont':'VT','Virginia':'VA','Washington':'WA','West Virginia':'WV','Wisconsin':'WI'}
# Common nicknames / abbreviations (lowercased matching happens in the browser).
AL = {
 'Icahn School of Medicine at Mount Sinai': ['ISMMS','Mount Sinai','Sinai','Icahn'],
 'David Geffen School of Medicine at UCLA': ['UCLA','DGSOM','Geffen','UCLA DGSOM'],
 'Keck School of Medicine of the University of Southern California': ['USC','Keck','KSOM'],
 'Stanford University School of Medicine': ['Stanford'],
 'University of California, Irvine School of Medicine': ['UCI','UC Irvine'],
 'University of California, San Diego School of Medicine': ['UCSD','UC San Diego'],
 'University of California, San Francisco School of Medicine': ['UCSF'],
 'University of California, Davis School of Medicine': ['UC Davis'],
 'University of California, Riverside School of Medicine': ['UCR','UC Riverside'],
 'Frank H. Netter MD School of Medicine at Quinnipiac University': ['Netter','Quinnipiac'],
 'Yale School of Medicine': ['Yale','YSM'],
 'George Washington University School of Medicine and Health Sciences': ['GW','GWU','George Washington'],
 'Georgetown University School of Medicine': ['Georgetown','GUSOM'],
 'Chicago Medical School at Rosalind Franklin University of Medicine and Science': ['Rosalind Franklin','RFUMS','CMS'],
 'Loyola University Chicago Stritch School of Medicine': ['Loyola','Stritch','SSOM'],
 'Northwestern University Feinberg School of Medicine': ['Northwestern','Feinberg','NUFSM'],
 'Rush Medical College of Rush University Medical Center': ['Rush'],
 'University of Chicago Pritzker School of Medicine': ['UChicago','Pritzker'],
 'University of Illinois College of Medicine': ['UIC','UICOM','University of Illinois Chicago','University of Illinois at Chicago'],
 'Johns Hopkins University School of Medicine': ['Johns Hopkins','JHU','Hopkins'],
 'Harvard Medical School': ['Harvard','HMS'],
 'Boston University Aram V. Chobanian & Edward Avedisian School of Medicine': ['BU','BUSM','Boston University'],
 'Tufts University School of Medicine': ['Tufts','TUSM'],
 'University of Massachusetts T.H. Chan School of Medicine': ['UMass','UMass Chan','UMass Chan Medical School'],
 'Oakland University William Beaumont School of Medicine': ['OUWB','Oakland'],
 'University of Michigan Medical School': ['UMich','Michigan'],
 'Wayne State University School of Medicine': ['Wayne State','WSU'],
 'Western Michigan University Homer Stryker M.D. School of Medicine': ['WMed','Western Michigan','Stryker'],
 'University of Minnesota Medical School': ['UMN','University of Minnesota'],
 'University of Missouri-Kansas City School of Medicine': ['UMKC'],
 'Washington University in St. Louis School of Medicine': ['WashU','WUSM'],
 'Geisel School of Medicine at Dartmouth': ['Dartmouth','Geisel'],
 'Hackensack Meridian School of Medicine': ['HMSOM','Hackensack'],
 'Rutgers New Jersey Medical School': ['NJMS'],
 'Rutgers Robert Wood Johnson Medical School': ['RWJ','RWJMS','Robert Wood Johnson'],
 'Albert Einstein College of Medicine': ['Einstein','AECOM'],
 'Columbia University Vagelos College of Physicians and Surgeons': ['Columbia','Columbia VP&S','VP&S','P&S'],
 'Donald and Barbara Zucker School of Medicine at Hofstra/Northwell': ['Zucker','Hofstra'],
 'NYU Grossman School of Medicine': ['NYU','NYU Grossman'],
 'Renaissance School of Medicine at Stony Brook University': ['Stony Brook','RSOM'],
 'SUNY Downstate Health Sciences University College of Medicine': ['Downstate','SUNY Downstate'],
 'SUNY Upstate Medical University Norton College of Medicine': ['Upstate','SUNY Upstate'],
 'Jacobs School of Medicine and Biomedical Sciences at the University at Buffalo': ['Buffalo','UB Jacobs'],
 'Weill Cornell Medicine': ['Cornell','WCM','Weill Cornell'],
 'Duke University School of Medicine': ['Duke'],
 'University of North Carolina School of Medicine': ['UNC','UNC Chapel Hill'],
 'Wake Forest University School of Medicine': ['Wake Forest'],
 'Wright State University Boonshoft School of Medicine': ['Boonshoft','Wright State'],
 'Case Western Reserve University School of Medicine': ['Case Western','CWRU'],
 'Northeast Ohio Medical University College of Medicine': ['NEOMED'],
 'The Ohio State University College of Medicine': ['Ohio State','OSU'],
 'University of Toledo College of Medicine and Life Sciences': ['Toledo','UToledo'],
 'Drexel University College of Medicine': ['Drexel'],
 'Lewis Katz School of Medicine at Temple University': ['Temple','LKSOM'],
 'Penn State College of Medicine': ['Penn State'],
 'Perelman School of Medicine at the University of Pennsylvania': ['Penn','UPenn','Perelman'],
 'Sidney Kimmel Medical College at Thomas Jefferson University': ['Jefferson','SKMC','Thomas Jefferson'],
 'University of Pittsburgh School of Medicine': ['Pitt','UPMC'],
 'The Warren Alpert Medical School of Brown University': ['Brown','Alpert'],
 'Vanderbilt University School of Medicine': ['Vanderbilt'],
 'Baylor College of Medicine': ['Baylor','BCM'],
 'McGovern Medical School at UTHealth Houston': ['McGovern','UTHealth'],
 'UT Southwestern Medical School': ['UTSW','UT Southwestern'],
 'Emory University School of Medicine': ['Emory'],
 'University of Miami Leonard M. Miller School of Medicine': ['Miami','UM Miller'],
 'University of Virginia School of Medicine': ['UVA'],
 'Virginia Commonwealth University School of Medicine': ['VCU'],
 'University of Washington School of Medicine': ['UW','UWSOM'],
 'University of Wisconsin School of Medicine and Public Health': ['UW Madison','UWSMPH'],
 'Mayo Clinic Alix School of Medicine': ['Mayo'],
 'Cooper Medical School of Rowan University': ['Cooper','CMSRU'],
 'New York Medical College': ['NYMC'],
 'CUNY School of Medicine': ['CUNY'],
 'Albany Medical College': ['Albany Med','AMC'],
 'Midwestern University Chicago College of Osteopathic Medicine': ['Midwestern','MWU CCOM'],
 'New York Institute of Technology College of Osteopathic Medicine': ['NYIT','NYIT-COM'],
 'Philadelphia College of Osteopathic Medicine': [],
 'Rowan-Virtua School of Osteopathic Medicine': ['Rowan SOM','RowanSOM','Rowan Virtua','Rowan-Virtua SOM'],
 'Touro College of Osteopathic Medicine - Harlem': ['TouroCOM Harlem','Touro Harlem'],
 'Touro College of Osteopathic Medicine - Middletown': ['Touro Middletown'],
 'University of New England College of Osteopathic Medicine': ['UNE'],
 'Western University of Health Sciences College of Osteopathic Medicine of the Pacific': ['WesternU','WesternU COMP','Western University of Health Sciences'],
 'A.T. Still University School of Osteopathic Medicine in Arizona': ['SOMA','ATSU SOMA'],
 'Campbell University Jerry M. Wallace School of Osteopathic Medicine': ['Campbell'],
 'Michigan State University College of Osteopathic Medicine': ['MSU COM'],
 'Lake Erie College of Osteopathic Medicine - Erie': ['LECOM'],
}
rows = []
for line in MD.splitlines():
    st, name, city = [x.strip() for x in line.split('|')]
    rows.append(dict(name=name, short_name=None, kind='MD', city=city, state=ST[st], aliases=AL.get(name, [])))
for line in DO.splitlines():
    name, short, city, st = [x.strip() for x in line.split('|')]
    al = list(dict.fromkeys(AL.get(name, [])))
    rows.append(dict(name=name, short_name=short, kind='DO', city=city, state=st, aliases=al))
# International and undergraduate schools already used by members.
rows += [
 dict(name="St. George's University School of Medicine", short_name='SGU', kind='International', city='St. George', state=None, aliases=["St. George's", 'SGU']),
]
names = [r['name'] for r in rows]; assert len(names) == len(set(names)), [n for n in names if names.count(n) > 1]
for k in AL: assert k in names, k
json.dump(rows, open('/home/claude/schools/schools.json', 'w'), indent=0)
def q(v): return 'null' if v is None else "'" + v.replace("'", "''") + "'"
def arr(a): return "'{}'::text[]" if not a else 'array[' + ','.join(q(x) for x in a) + ']'
vals = ',\n'.join(f"({q(r['name'])},{q(r['short_name'])},{q(r['kind'])},{q(r['city'])},{q(r['state'])},{arr(r['aliases'])})" for r in rows)
open('/home/claude/schools/seed.sql', 'w').write(f"insert into public.schools (name, short_name, kind, city, state, aliases) values\n{vals}\non conflict (name) do nothing;\n")
print(len(rows), 'schools;', sum(r['kind']=='MD' for r in rows), 'MD,', sum(r['kind']=='DO' for r in rows), 'DO')
