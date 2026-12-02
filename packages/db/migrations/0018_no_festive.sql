UPDATE `events` SET `occasion` = 'other' WHERE `occasion` = 'festive';--> statement-breakpoint
UPDATE `templates` SET `occasions` = (
  SELECT json_group_array(value) FROM json_each(`templates`.`occasions`) WHERE value <> 'festive'
) WHERE `occasions` LIKE '%festive%';