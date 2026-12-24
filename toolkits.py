from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from pypdf import PdfReader,PdfWriter
from pypdf.constants import UserAccessPermissions as Perm
import io,secrets
out=Path('Toolkits')
out.mkdir(exist_ok=True)
navy=HexColor('#142e47')
gold=HexColor('#896038')
line=HexColor('#b5b8b8')
paper=HexColor('#faf8f1')
def txt(x,y,t,pt=12,font='Helvetica',color=navy):
 c.setFont(font,pt);c.setFillColor(color);c.drawString(x,y,t)
def header(n):
 txt(45,795,'THE HUMAN ARCHITECTURE FRAMEWORK',10,'Helvetica-Bold')
 txt(435,795,'PILLAR 0'+pillar+'   /   DRAFT',10,'Helvetica-Bold',gold)
 c.setStrokeColor(line);c.line(45,780,550,780);c.line(45,63,550,63)
 txt(45,40,'Sample exercise for review  /  Save a copy to keep your responses.',10)
 txt(507,40,str(n)+'  /  2',10,'Helvetica-Bold',gold)
def field(n,t,y,h=80):
 txt(45,y,t,12,'Helvetica-Bold')
 f.textfield(name=n,tooltip=t,x=45,y=y-h-12,width=505,height=h,borderWidth=0.65,borderColor=line,fillColor=paper,textColor=navy,fontSize=12,maxlen=(h//16)*65,fieldFlags='multiline')
def equal_date(t):
 txt(355,723,t,10,'Helvetica-Bold',gold)
 f.textfield(name='review_date',tooltip=t,x=355,y=678,width=195,height=33,borderWidth=0.65,borderColor=line,fillColor=paper,textColor=navy,fontSize=12,maxlen=22)
for pillar,key,title,a,b,choices in [
 ('3','parent','Responsive Parenting','What happened just before the conversation changed?','What might your child have been trying to communicate?',['Pause before responding','Reflect back what I heard','Agree on a routine']),
 ('5','work','Professional Vitality','Which part of your workday felt unusually demanding?','Which expectation shaped your response?',['Protect a break','Clarify a deadline','Discuss a boundary']),
 ('6','study','Scholar Mindset','When did you hesitate or stop working on the task?','What did you tell yourself about the setback?',['Start with ten minutes','Ask for feedback','Break down the task'])]:
 name=title.replace(' ','-')
 m=out/(name+'-Master.pdf')
 c=Canvas(str(m),pagesize=A4);c.setTitle(title+' | Sample toolkit');f=c.acroForm
 header(1)
 txt(45,724,title,28,'Times-Roman')
 txt(45,675,'01    NOTICE A PATTERN',10,'Helvetica-Bold',gold)
 txt(45,645,'Choose one recent moment.',15,'Times-Italic')
 txt(45,621,'Leave out names and identifying details.',11)
 c.drawImage(ImageReader('public/'+key+'.webp'),377,583,158,175,preserveAspectRatio=True)
 field('moment',a,554,98);field('thought',b,401,96)
 txt(45,252,'How did the moment feel?',12,'Helvetica-Bold')
 for i,item in enumerate(['Manageable','Uncertain','Overwhelming']):
  x=46+i*167
  f.radio(name='feeling',value=item,tooltip='Select one response',x=x,y=209,buttonStyle='circle',size=16,fillColor=paper,borderColor=navy,textColor=navy,selected=False)
  txt(x+24,212,item,11)
 txt(45,164,'Which response would you like to try?',12,'Helvetica-Bold')
 f.choice(name='next_action',options=['Choose an action']+choices,value='Choose an action',x=45,y=110,width=505,height=36,fontSize=12,fillColor=paper,textColor=navy,borderColor=line,tooltip='Choose an action',fieldFlags='combo')
 c.showPage();header(2)
 txt(45,722,'02    TRY A CHANGE',10,'Helvetica-Bold',gold)
 txt(45,679,'A small experiment',26,'Times-Roman')
 equal_date('Review date')
 field('plan','When will you try the response you selected?',624,90)
 field('support','What might get in the way, and what would help?',473,92)
 txt(45,323,'Before the next conversation',12,'Helvetica-Bold')
 for i,item in enumerate(['I have chosen a specific time.','I know what I want to observe.','I saved my own copy.']):
  f.checkbox(name='step'+str(i+1),tooltip=item,x=45,y=285-i*26,size=15,fillColor=paper,borderColor=line,textColor=navy,buttonStyle='check',checked=False)
  txt(71,288-i*26,item,11)
 field('reflection','Afterwards, what did you notice?',192,95)
 c.showPage();c.save()
 w=PdfWriter(clone_from=str(m));w.page_layout='/OneColumn'
 w.encrypt('',secrets.token_urlsafe(30),permissions_flag=Perm.PRINT|Perm.FILL_FORM_FIELDS|Perm.EXTRACT_TEXT_AND_GRAPHICS|Perm.PRINT_TO_REPRESENTATION,algorithm='AES-256')
 file=out/(name+'-Client.pdf');w.write(file)
 for fn in (file,m):
  r=PdfReader(fn,password='' if fn==file else None)
  assert len(r.pages)==2 and len(r.get_fields())==11
  test=PdfWriter(clone_from=r)
  test.update_page_form_field_values(None,{'moment':'Example','feeling':'/Uncertain','next_action':choices[0],'step1':'/Yes','plan':'Tomorrow'},auto_regenerate=False)
  buff=io.BytesIO();test.write(buff);buff.seek(0);v=PdfReader(buff).get_fields()
  for k,expect in [('moment','Example'),('feeling','/Uncertain'),('step1','/Yes'),('plan','Tomorrow'),('next_action',choices[0])]:assert v[k]['/V']==expect,(k,v[k])
  print(fn,'passed')
