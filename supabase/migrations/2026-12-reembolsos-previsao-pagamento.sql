-- Campo livre pra anotar a data prevista de pagamento de cada pedido de
-- reembolso (independente da data_recebimento, que só é preenchida quando
-- o status vira "recebido"). Seguro para rodar de novo.

alter table reembolsos_obra add column if not exists data_previsao_pagamento date;
