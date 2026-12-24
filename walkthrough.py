from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from pypdf import PdfReader
screens=[
(1,'Welcome','Start with a real situation','Choose Explore programmes to compare the three options, or Help me choose for a guided introduction. Returning clients can go directly to My Journey.','Open THA-Practice.html in Chrome or Edge. The demo runs on one device. Use fictional details only.'),
(2,'Programmes','Choose a starting point','Select parenting, working life or study. Enter a name, email and country to review a proposal before making a decision.','The optional Clarity Call costs US$125. The credit window lasts 14 days from the completed call. Demo programme fees are examples.'),
(3,'Founder workspace','See what needs attention','Select Founder dashboard in the footer. In an empty demo, select Load five sample journeys. Start with the attention list, then open a name to review its history.','Private notes and follow-up dates stay in the founder view. Share a session summary only after reviewing its contents.'),
(8,'Calendar','Set your working hours','Choose Calendar, then Weekly availability. Pick working days, start and end times, breaks, session length, days off and the daily appointment limit.','Generating a schedule replaces open times. Existing appointments remain booked. The schedule covers the selected number of weeks.'),
(4,'My Journey','Find the next action','The client sees their current stage and the action to take. Select Video + workbook to open a booked session. Use the calendar link for a personal calendar entry.','To change a booking, use Change or cancel this appointment. A cancellation does not automatically issue a refund.'),
(5,'Video and workbook','Work on the same page','For the demo, select Open founder tab and join in both tabs. The founder can guide page changes. The client can share answers for one page or keep them private.','Save each edited PDF before closing. Ink is temporary. The demo shows local video only. A hosted call between devices still needs verification.'),
(6,'After a session','Follow up on one action','After marking the session complete, the founder can share a summary and a list of actions. The client ticks off actions as they try them.','The reflection journal stays in the current tab. Download a copy to keep it. Submitted feedback is visible to the founder.'),
(7,'Reports','Review your practice','Choose a date range to filter by enquiry date. Review conversion, recorded payments, cancellations and feedback. Export the figures as an Excel workbook.','This walkthrough uses fictional clients. No live payments, emails, signatures or international calls were made.')]
c=Canvas('THA-Walkthrough.pdf',pagesize=(960,540))
c.setTitle('THA | A guide to the practice')
for i,(n,topic,title,body,note) in enumerate(screens,1):
 c.bookmarkPage(str(i));c.addOutlineEntry(topic,str(i))
 def tx(x,y,s,f='Helvetica',size=12,col='#132e49'):
  c.setFillColor(HexColor(col));c.setFont(f,size);c.drawString(x,y,s)
 def lines(y,s,font,size,gap,col):
  for line in simpleSplit(s,font,size,228):
   tx(30,y,line,font,size,col);y-=gap
  return y
 c.setFillColor(HexColor('#f6f2e9'));c.rect(0,0,960,540,fill=1,stroke=0)
 tx(30,505,'THE HUMAN ARCHITECTURE FRAMEWORK', 'Helvetica-Bold',10)
 tx(860,505,'GUIDE    %02d / 08'%i,'Helvetica',9,'#765326')
 c.setStrokeColor(HexColor('#cabfae'));c.line(30,488,930,488)
 tx(30,441,topic.upper(),'Helvetica-Bold',10,'#765326')
 y=lines(392,title,'Times-Roman',29,32,'#132e49')
 y=lines(y-16,body,'Helvetica',13,18,'#132e49')
 assert y>163,(i,y)
 c.line(30,159,255,159)
 assert lines(138,note,'Helvetica',11.5,16,'#475660')>12
 c.drawImage('tour-'+str(n)+'.jpg',282,38,648,432)
 c.showPage()
c.save()
assert len(PdfReader('THA-Walkthrough.pdf').pages)==8
