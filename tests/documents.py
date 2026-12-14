"""Pruebas funcionales sobre el servidor indicado en MISE_URL (por defecto 127.0.0.1:5173)."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json, os
OUT=Path('test-results');OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('MISE_URL','http://127.0.0.1:5173'));expect(page.get_by_role('heading',name='Mis emplatados.')).to_be_visible()
 def click(label):
  page.get_by_role('button',name=label,exact=True).click(timeout=15000)
 click('Nuevo emplatado')
 click('Ingredientes')
 for name in ['Salmón','Brócoli','Zanahoria']:
  click('Añadir '+name)
 expect(page.get_by_label('Gravedad',exact=True)).to_be_checked()
 page.get_by_role('button',name='Perspectiva',exact=True).click()
 page.screenshot(path=str(OUT/'gravity.png'))
 for cost in [False,True]:
  for fmt in ['pdf','xlsx']:
   click('Exportar')
   if cost:
    click('Escandallo')
    price=page.get_by_label('Precio de Salmón',exact=True)
    expect(price).to_have_value('19')
    price.fill('20')
   else:
    page.get_by_label('Elaboración',exact=True).fill('Preparar los ingredientes y cocinar el salmón.')
    page.get_by_label('Notas de montaje (opcional)').fill('Servir sobre la base de verduras.')
   page.get_by_label('Formato del documento').select_option(fmt)
   with page.expect_download(timeout=15000) as d:click('Descargar '+('PDF' if fmt=='pdf' else 'Excel'))
   path=OUT/(('escandallo' if cost else 'operativa')+'.'+fmt)
   d.value.save_as(path)
   print(path,flush=True)
 assert not errors,errors
