UPDATE `events` SET `occasion` = 'other' WHERE `occasion` = 'festive';--> statement-breakpoint
UPDATE `events` SET `draft_content` = json_set(`draft_content`, '$.occasion', 'other') WHERE json_extract(`draft_content`, '$.occasion') = 'festive';--> statement-breakpoint
UPDATE `templates` SET `occasions` = (
  SELECT json_group_array(value) FROM json_each(`templates`.`occasions`) WHERE value <> 'festive'
) WHERE `occasions` LIKE '%festive%';