from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader,simpleSplit
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader,PdfWriter
from pypdf.constants import UserAccessPermissions as U
import secrets,io
out=Path('Sequence')
out.mkdir(exist_ok=True)
items=[
('foundation','A starting point','Look at the unfinished building. Which part of your life feels like a work in progress?','What is already in place?','What would you like to build next?',['Time','Support','A clearer plan']),
('structure','Everyday structure','Each floor depends on the one below it. Think about the routines that hold your day together.','Which routine helps your day run well?','Which routine would you change, and how?',['Morning','During the day','Evening']),
('tower','A wider view','Imagine looking down from the tower. What might you notice from a little further away?','Describe a situation that has your attention.','How might someone else see it?',['My perspective','Another person’s','Both']),
('building','What shapes a decision?','The clock, doors and gathering spaces suggest different influences. Recall one recent choice.','Who or what influenced your choice?','What would you give more weight to next time?',['Time','Relationships','Personal values']),
('parent','Learning together','Think of a moment when someone needed support. You can write from either side of the conversation.','What did you hear or see in that moment?','What could you ask before offering advice?',['Listen','Ask a question','Offer help']),
('bridge','Crossing the bridge','Think about a change in your studies, work or family life. Where are you in that transition?','What are you moving from, and towards?','What will you carry with you across that change?',['Preparing','In transition','Settling in']),
('work','Under pressure','A change in the weather can be gradual. Think about the earliest sign that your day is becoming demanding.','What changes first when pressure builds?','What could you do when you notice that sign?',['Pause','Adjust a demand','Ask for support']),
('study','Following a clue','Think about a question or a task you have been avoiding. Look for the smallest useful clue.','What are you trying to understand?','What could you try for ten minutes?',['Read an example','Ask someone','Try it myself']),
('tools','Your personal toolkit','Review your earlier answers. Choose one idea you would like to use beyond this session.','Which approach will you put into practice?','When will you try it, and how will you know it helped?',['Tomorrow','This week','This month'])]
navy=HexColor('#122d48');brass=HexColor('#80592c');line=HexColor('#a9b5bf');paper=HexColor('#f6f8fa')
def text(x,y,s,sz=11,font='Helvetica',color=navy):
 c.setFont(font,sz);c.setFillColor(color);c.drawString(x,y,s)
def rule(y):
 c.setStrokeColor(line);c.setLineWidth(.5);c.line(43,y,552,y)
def field(tag,title,y):
 text(43,y,title,12,'Helvetica-Bold')
 f.textfield(name=key+'_'+tag,tooltip=title,x=43,y=y-91,width=509,height=79,borderColor=line,fillColor=paper,borderWidth=.6,fontSize=11,textColor=navy,fieldFlags='multiline',maxlen=345)
def pic(key,x,y,w,h):
 c.drawImage(ImageReader('pdf-assets/'+key+'.jpg'),x,y,w,h,preserveAspectRatio=True,anchor='c')
for mode in ['Illustrations','Workbook-Master']:
 dest=out/('THA-'+mode+'.pdf')
 c=Canvas(str(dest),pagesize=A4,pageCompression=1)
 c.setTitle('The Human Architecture Framework | '+mode);c.setAuthor('THA project studio')
 for num,(key,title,intro,q1,q2,opts) in enumerate(items,1):
  c.bookmarkPage(key);c.addOutlineEntry(title,key)
  text(43,797,'THE HUMAN ARCHITECTURE FRAMEWORK',9,'Helvetica-Bold')
  text(514,797,f'{num:02} / 09',10,'Helvetica-Bold',brass);rule(782)
  if mode=='Illustrations':
   pic(key,24,96,547,655)
   rule(76);text(43,48,title,18,'Times-Italic')
   c.showPage();continue
  f=c.acroForm
  text(43,743,title,30,'Times-Roman')
  text(437,747,'SESSION WORKBOOK',10,'Helvetica-Bold',brass)
  for j,s in enumerate(simpleSplit(intro,'Helvetica',11.5,500)):text(44,714-16*j,s,11.5)
  pic(key,44,467,508,221)
  field('notice',q1,444);field('try',q2,326)
  text(43,201,['What would help most?','When will you try the change?','Which view will you revisit?','Which influence stands out?','What will you try first?','Where are you now?','What is your first step?','How will you begin?','When will you start?'][num-1],12,'Helvetica-Bold')
  for j,o in enumerate(opts):
   x=44+j*170
   f.radio(name=key+'_focus',value='Choice'+str(j+1),tooltip=o,x=x,y=164,size=15,buttonStyle='circle',fillColor=paper,textColor=navy,borderColor=navy)
   text(x+22,167,o)
  f.checkbox(name=key+'_flag',tooltip='Discuss this page',x=44,y=112,size=15,borderColor=navy,fillColor=paper,textColor=navy,buttonStyle='check')
  text(67,115,'Discuss this page in my session',10)
  f.choice(name=key+'_review',options=['Review status','To revisit','Discussed','Ready to try','Completed'],value='Review status',tooltip='Review status',x=340,y=104,width=211,height=30,borderColor=line,textColor=navy,fillColor=paper,fontSize=11,fieldFlags='combo')
  rule(82);text(43,58,'Save a copy in Acrobat Reader to keep your answers. Use the page numbers to jump between exercises.',9)
  for j,(slug,*_) in enumerate(items,1):
   x=43+(j-1)*58
   text(x,27,format(j,'02'),11,'Helvetica-Bold' if j==num else 'Helvetica',brass if j==num else navy)
   c.linkRect('',slug,(x-4,18,x+28,44),relative=0,thickness=0)
  c.showPage()
 c.save()
 w=PdfWriter(clone_from=str(dest));w.page_layout='/OneColumn'
 with open(dest,'wb') as handle:w.write(handle)
w=PdfWriter(clone_from=str(dest))
w.encrypt('',secrets.token_urlsafe(28),permissions_flag=U.FILL_FORM_FIELDS|U.PRINT|U.EXTRACT_TEXT_AND_GRAPHICS|U.PRINT_TO_REPRESENTATION,algorithm='AES-256')
w.write(out/'THA-Workbook.pdf')
for fn in out.glob('*.pdf'):
 if fn.name=='THA-Photographs.pdf':continue
 r=PdfReader(fn)
 if r.is_encrypted:r.decrypt('')
 assert len(r.pages)==len(r.outline)==9
 assert [x.title for x in r.outline]==[v[1] for v in items]
 if 'Workbook' in fn.name:
  assert len(r.get_fields())==45
  w=PdfWriter(clone_from=r)
  answers={}
  for i,(key,*_) in enumerate(items):
   assert len([a for a in r.pages[i]['/Annots'] if a.get_object()['/Subtype']=='/Widget'])==7
   answers.update({key+'_notice':'Review '+str(i),key+'_try':'A test response',key+'_focus':'/Choice2',key+'_flag':'/Yes',key+'_review':'Discussed'})
  w.update_page_form_field_values(None,answers,auto_regenerate=False)
  buf=io.BytesIO();w.write(buf);buf.seek(0);fields=PdfReader(buf).get_fields()
  assert all(fields[k]['/V']==v for k,v in answers.items())
 print(fn,fn.stat().st_size)

