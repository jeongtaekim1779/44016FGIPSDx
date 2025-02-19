using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CompletenessDetailsController : ControllerBase
    {
        private readonly ILogger<CompletenessDetailsController> _logger;
        private readonly CompletenessDataService _completenessDataService;

        public CompletenessDetailsController(ILogger<CompletenessDetailsController> logger, CompletenessDataService completenessDataService)
        {
            _logger = logger;
            _completenessDataService = completenessDataService;
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_TAG_COMPLETENESS_SUMMARY>>> GetAllData()
        {
            var data = await _completenessDataService.GetCompletenessDetails();
            return Ok(data);
        }

        [Authorize]
        [HttpGet("{config}/{discipline}")]
        public async Task<ActionResult<List<FGIP_TAG_COMPLETENESS_DETAILS>>> GetDataByConfigAndDiscipline(string config, string discipline)
        {
            if (string.IsNullOrEmpty(config) || string.IsNullOrEmpty(discipline))
            {
                return BadRequest("Config and Discipline parameters are required.");
            }

            var data = await _completenessDataService.GetCompletenessDetailsByConfigAndDiscipline(config, discipline);
            return Ok(data);
        }

        [Authorize]
        [HttpPost]
        public async Task<ActionResult<List<FGIP_TAG_COMPLETENESS_DETAILS>>> GetDataByConfigAndClassAndPropertyDef([FromBody] CompletenessDetailsRequest completenessDetailsRequest)
        {
            var config = completenessDetailsRequest.config;
            var classificationName = completenessDetailsRequest.classificationName;
            var propertyUID = completenessDetailsRequest.propertyUID;
            

            var data = await _completenessDataService.GetDataByConfigAndClassAndPropertyDef(completenessDetailsRequest);
            return Ok(data);
        }
    }
}
