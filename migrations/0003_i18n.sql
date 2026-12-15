-- Языки: азербайджанский (az) и грузинский (ka). Русский остаётся в основных колонках.
ALTER TABLE categories ADD COLUMN name_az TEXT NOT NULL DEFAULT '';
ALTER TABLE categories ADD COLUMN name_ka TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN name_az TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN name_ka TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN description_az TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN description_ka TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN lang TEXT NOT NULL DEFAULT 'ru';

UPDATE categories SET name_az='Pizza', name_ka='პიცა' WHERE name='Пицца';
UPDATE categories SET name_az='Burgerlər', name_ka='ბურგერები' WHERE name='Бургеры';
UPDATE categories SET name_az='Xinkali', name_ka='ხინკალი' WHERE name='Хинкали';
UPDATE categories SET name_az='Xaçapuri', name_ka='ხაჭაპური' WHERE name='Хачапури';
UPDATE categories SET name_az='Şaşlıq', name_ka='მწვადი' WHERE name='Шашлык';
UPDATE categories SET name_az='Salatlar', name_ka='სალათები' WHERE name='Салаты';
UPDATE categories SET name_az='İçkilər', name_ka='სასმელები' WHERE name='Напитки';
UPDATE categories SET name_az='Desertlər', name_ka='დესერტები' WHERE name='Десерты';

UPDATE items SET name_az='Marqarita', name_ka='მარგარიტა', description_az='Pomidor sousu, motsarella, reyhan', description_ka='ტომატის სოუსი, მოცარელა, ბაზილიკი' WHERE name='Маргарита';
UPDATE items SET name_az='Pepperoni', name_ka='პეპერონი', description_az='Ədviyyatlı pepperoni kolbasası, motsarella', description_ka='ცხარე პეპერონის ძეხვი, მოცარელა' WHERE name='Пепперони';
UPDATE items SET name_az='Çizburger', name_ka='ჩიზბურგერი', description_az='Mal əti kotleti, çedar, sous, tərəvəz', description_ka='საქონლის კატლეტი, ჩედარი, სოუსი, ბოსტნეული' WHERE name='Чизбургер';
UPDATE items SET name_az='Qoşa burger', name_ka='ორმაგი ბურგერი', description_az='İki kotlet, ikiqat pendir, xüsusi sous', description_ka='ორი კატლეტი, ორმაგი ყველი, ფირმენული სოუსი' WHERE name='Двойной бургер';
UPDATE items SET name_az='Ətli xinkali', name_ka='ხორციანი ხინკალი', description_az='5 ədəd, mal və donuz əti, içində bulyon', description_ka='5 ცალი, საქონლისა და ღორის ხორცი, შიგნით ბულიონი' WHERE name='Хинкали с мясом';
UPDATE items SET name_az='Pendirli xinkali', name_ka='ყველის ხინკალი', description_az='5 ədəd, imeretin pendiri', description_ka='5 ცალი, იმერული ყველი' WHERE name='Хинкали с сыром';
UPDATE items SET name_az='İmeretin xaçapurisi', name_ka='იმერული ხაჭაპური', description_az='Pendirli dəyirmi çörək', description_ka='მრგვალი ხაჭაპური ყველით' WHERE name='Хачапури по-имеретински';
UPDATE items SET name_az='Acarıstan xaçapurisi', name_ka='აჭარული ხაჭაპური', description_az='Pendir, yumurta və yağlı qayıq', description_ka='ნავი ყველით, კვერცხით და კარაქით' WHERE name='Хачапури по-аджарски';
UPDATE items SET name_az='Donuz əti şaşlığı', name_ka='ღორის მწვადი', description_az='300 q, soğan, narşərab sousu', description_ka='300 გ, ხახვი, ნარშარაბის სოუსი' WHERE name='Шашлык из свинины';
UPDATE items SET name_az='Toyuq şaşlığı', name_ka='ქათმის მწვადი', description_az='300 q, soğan, tkemali sousu', description_ka='300 გ, ხახვი, ტყემლის სოუსი' WHERE name='Шашлык из курицы';
UPDATE items SET name_az='Yunan salatı', name_ka='ბერძნული სალათი', description_az='Tərəvəz, feta, zeytun, zeytun yağı', description_ka='ბოსტნეული, ფეტა, ზეთისხილი, ზეითუნის ზეთი' WHERE name='Греческий салат';
UPDATE items SET name_az='Toyuqlu Sezar', name_ka='ცეზარი ქათმით', description_az='Romano, toyuq, parmezan, suxari', description_ka='რომანო, ქათამი, პარმეზანი, სუხარი' WHERE name='Цезарь с курицей';
UPDATE items SET name_az='Kola 0,5 l', name_ka='კოლა 0,5 ლ', description_az='Soyuq', description_ka='გაცივებული' WHERE name='Кола 0,5 л';
UPDATE items SET name_az='«Tarxun» limonadı', name_ka='ლიმონათი „ტარხუნა“', description_az='Gürcü limonadı 0,5 l', description_ka='ქართული ლიმონათი 0,5 ლ' WHERE name='Лимонад «Тархун»';
UPDATE items SET name_az='Borjomi 0,5 l', name_ka='ბორჯომი 0,5 ლ', description_az='Mineral su', description_ka='მინერალური წყალი' WHERE name='Боржоми 0,5 л';
UPDATE items SET name_az='Bal tortu', name_ka='თაფლის ტორტი', description_az='Zərif bal tortu, porsiya', description_ka='ნაზი თაფლის ტორტი, ულუფა' WHERE name='Медовик';
UPDATE items SET name_az='Çizkeyk', name_ka='ჩიზქეიქი', description_az='Klassik, porsiya', description_ka='კლასიკური, ულუფა' WHERE name='Чизкейк';
