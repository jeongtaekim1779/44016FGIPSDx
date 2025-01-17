using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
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
    public class ConsistencyTagDetailsController : ControllerBase
    {
        private readonly ILogger<ConsistencyTagDetailsController> _logger;
        private readonly IConsistencyDataService _consistencyDataService;

        public ConsistencyTagDetailsController(ILogger<ConsistencyTagDetailsController> logger, IConsistencyDataService consistencyDataService)
        {
            _logger = logger;
            _consistencyDataService = consistencyDataService;
        }

        [HttpGet]
        public async Task<ActionResult<List<FGIP_CONSISTENCY_TAG_SUMMARY>>> GetAllData()
        {
            var data = await _consistencyDataService.GetConsistencyTagDetails();
            return Ok(data);
        }

        [HttpGet("{config}/{discipline}")]
        public async Task<ActionResult<List<FGIP_CONSISTENCY_TAG_DETAILS>>> GetDataByConfigAndDiscipline(string config, string discipline)
        {
            if (string.IsNullOrEmpty(config) || string.IsNullOrEmpty(discipline))
            {
                return BadRequest("Config and Discipline parameters are required.");
            }

            var data = await _consistencyDataService.GetConsistencyTagDetailsByConfigAndDiscipline(config, discipline);
            return Ok(data);
        }
    }
}
