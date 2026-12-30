var express = require('express');
var router = express.Router();
//var Joi = require('joi');

/* GET home page. */
router.get('/', function(req, res, next) {
  res.render('task', { title: 'Tasks' });
});

module.exports = router;